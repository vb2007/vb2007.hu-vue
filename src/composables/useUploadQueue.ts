import { computed, onBeforeUnmount, ref, type Ref } from "vue";
import { useLatestRequest } from "@/composables/useLatestRequest";
import {
  SIGNED_LINK_REFRESH_LEAD_MS,
  useSignedLinkRefresh
} from "@/composables/useSignedLinkRefresh";
import { Endpoints } from "@/constants/endpoints";
import { HttpStatus } from "@/constants/http";
import { Messages } from "@/constants/messages";
import { apiRequest } from "@/scripts/api/client";
import { isLoggedIn } from "@/scripts/authentication/authState";
import {
  discardChunked,
  linkExpiresAt,
  sendUpload,
  UploadError,
  validateFile
} from "@/scripts/uploads/upload";
import { formatExactBytes } from "@/scripts/utility/sizeUtil";
import type { Upload, UploadUsage, UploadVisibility } from "@/types/api/uploads";

export const PARALLEL_UPLOADS = 2;

/**
 * `rejected` is the pre-check saying no (wrong type, over the quota): retrying can't help, unlike
 * `failed`. The pre-check's upload cap refusal is `failed`, since deleting uploads lifts it, and so
 * is its file size refusal, since the admin may have raised the limit since usage loaded.
 */
export type QueueStatus = "queued" | "uploading" | "done" | "failed" | "rejected" | "cancelled";

export interface QueueItem {
  id: number;
  file: File;
  visibility: UploadVisibility;
  status: QueueStatus;
  /** 0 to 1. */
  progress: number;
  error: string;
  /** Why a finished private file's link couldn't be renewed; the ticket shows it in its place. */
  linkError: string;
  result: Upload | null;
  /** A failed chunked upload's session on the API, which Retry resumes; "" for none. */
  sessionUrl: string;
}

/**
 * Files waiting for, going through or done with an upload. Runs `PARALLEL_UPLOADS` at a time and
 * calls `onUploaded` after each one lands, so the list and the storage meter can refresh, and
 * `onRefused` when the API turns one away with a 409 or 413, or with no answer (its early 413 can
 * read as a dropped connection), so the meter and the limits catch up; and when the pre-check
 * turns one away as too large, so a retry goes by a limit the admin may have raised.
 */
export const useUploadQueue = (
  usage: Ref<UploadUsage | null>,
  onUploaded: (upload: Upload) => void,
  onRefused: () => void
) => {
  const items = ref<QueueItem[]>([]);
  const controllers = new Map<number, AbortController>();
  let nextId = 1;

  const find = (id: number) => items.value.find((item) => item.id === id)!;

  /**
   * Files queued or in flight, not counted in `usage` yet.
   * shortcut: one the API stored before its answer arrived counts twice if usage reloads meanwhile; harmless, since the API checks again.
   */
  const pending = () =>
    items.value.filter((item) => item.status === "queued" || item.status === "uploading");

  /** `validateFile` with what's pending counted against the quota and the upload cap. */
  const check = (file: File) => {
    const files = pending();
    const bytes = files.reduce((sum, item) => sum + item.file.size, 0);
    return validateFile(file, usage.value, bytes, files.length);
  };

  /** What a pre-check's answer makes of a file. */
  const statusFor = (error: string): QueueStatus => {
    if (!error) return "queued";
    const retryable =
      usage.value &&
      (error === Messages.Uploads.tooManyUploads(usage.value.maxCount) ||
        error === Messages.Uploads.tooLarge(formatExactBytes(usage.value.maxFileSizeBytes)));
    return retryable ? "failed" : "rejected";
  };

  /** Whether a file is over the limit usage last gave, which the admin may have raised since. */
  const isOverLimit = (file: File) => !!usage.value && file.size > usage.value.maxFileSizeBytes;

  const run = async (id: number) => {
    const item = find(id);
    const controller = new AbortController();
    controllers.set(id, controller);
    item.status = "uploading";
    item.progress = 0;
    item.error = "";
    item.sessionUrl = "";
    try {
      item.result = await sendUpload(
        item.file,
        item.visibility,
        (fraction) => (find(id).progress = fraction),
        controller.signal
      );
      item.status = "done";
      onUploaded(item.result);
    } catch (error) {
      const cancelled = error instanceof UploadError && error.cancelled;
      item.status = cancelled ? "cancelled" : "failed";
      item.error = cancelled ? "" : (error as Error).message;
      const { status, sessionUrl } = error as UploadError;
      item.sessionUrl = sessionUrl;
      const noAnswer = !cancelled && !status && isLoggedIn.value;
      if (noAnswer || status === HttpStatus.Conflict || status === HttpStatus.ContentTooLarge) {
        onRefused();
      }
    } finally {
      controllers.delete(id);
      pump();
    }
  };

  /** Starts queued files while there's room. */
  const pump = () => {
    const running = items.value.filter((item) => item.status === "uploading").length;
    items.value
      .filter((item) => item.status === "queued")
      .slice(0, Math.max(0, PARALLEL_UPLOADS - running))
      .forEach((item) => run(item.id));
  };

  const add = (files: Iterable<File>, visibility: UploadVisibility) => {
    let overLimit = false;
    for (const file of files) {
      overLimit ||= isOverLimit(file);
      const error = check(file);
      items.value.push({
        id: nextId++,
        file,
        visibility,
        status: statusFor(error),
        progress: 0,
        error,
        result: null,
        linkError: "",
        sessionUrl: ""
      });
    }
    pump();
    if (overLimit) onRefused();
  };

  const cancel = (id: number) => {
    const item = find(id);
    if (item.status === "uploading") {
      controllers.get(id)!.abort();
    } else if (item.status === "queued") {
      item.status = "cancelled";
    }
  };

  /** Tries a failed or cancelled file again, re-checking it first. */
  const retry = (id: number) => {
    const item = find(id);
    const error = check(item.file);
    item.error = error;
    item.status = statusFor(error);
    pump();
    // Refused again: ask for usage again, so the next retry goes by a raised limit.
    if (isOverLimit(item.file)) onRefused();
  };

  /**
   * Deletes the sessions failed chunked uploads left, once nothing will resume them: an account
   * can have only a few (vb2007/vb2007.hu-api#641). Even after a retry the pre-check refused, or
   * a cancel before it started again.
   */
  const discardSessions = (gone: QueueItem[]) =>
    gone.forEach((item) => item.sessionUrl && void discardChunked(item.sessionUrl));

  /** Takes files off the list, with their sessions. */
  const remove = (gone: (item: QueueItem) => boolean) => {
    discardSessions(items.value.filter(gone));
    items.value = items.value.filter((item) => !gone(item));
  };

  /** Takes one finished, failed or rejected file off the list. */
  const dismiss = (id: number) => remove((item) => item.id === id);

  const clearFinished = () =>
    remove((item) => item.status !== "queued" && item.status !== "uploading");

  const hasFinished = computed(() =>
    items.value.some((item) => item.status !== "queued" && item.status !== "uploading")
  );

  // Leaving deletes the sessions too: the ones in flight through their abort, the failed ones here.
  onBeforeUnmount(() => {
    controllers.forEach((controller) => controller.abort());
    discardSessions(items.value);
  });

  /** Finished private files, whose signed links expire; not the ones that can't be renewed. */
  const signed = () =>
    items.value.filter(
      (item) =>
        item.status === "done" && !item.linkError && linkExpiresAt(item.result!.url) !== undefined
    );

  /**
   * Asks for one ticket's link again. Resolves to whether that's settled: renewed, or refused for
   * good (the file is gone, or no longer the user's to ask for). A dropped connection isn't.
   */
  const renew = async (item: QueueItem, signal: AbortSignal) => {
    const result = await apiRequest(Endpoints.Uploads.get, {
      params: { id: item.result!.id },
      failure: Messages.Uploads.renewLinkFailed,
      signal,
      quietStatuses: [HttpStatus.NotFound]
    });
    if (signal.aborted) return false;
    if (result.ok) {
      item.result = result.data.upload;
      return true;
    }
    if (result.kind !== "http") return false;
    if (result.status === HttpStatus.NotFound) {
      item.linkError = Messages.Uploads.linkFileDeleted;
    } else if (result.status === HttpStatus.Forbidden) {
      item.linkError = Messages.Uploads.linkNotRenewed;
    } else {
      return false;
    }
    return true;
  };

  // Each ticket keeps a working link: the ones due are asked for again, until all of them settle.
  const latest = useLatestRequest();
  useSignedLinkRefresh(
    () => signed().map((item) => item.result!.url),
    async () => {
      const signal = latest.next();
      const due = signed().filter(
        (item) => linkExpiresAt(item.result!.url)! - SIGNED_LINK_REFRESH_LEAD_MS <= Date.now()
      );
      const settled = await Promise.all(due.map((item) => renew(item, signal)));
      return settled.every(Boolean);
    }
  );

  return { items, hasFinished, add, cancel, retry, dismiss, clearFinished };
};
