import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import type { DetailedError, PreviousUpload, UploadOptions } from "tus-js-client";
import { discardChunked, sendUpload, UploadError } from "@/scripts/uploads/upload";
import { Endpoints } from "@/constants/endpoints";
import { Limits } from "@/constants/limits";
import { onSessionRefused } from "@/scripts/api/client";
import { anUpload } from "@/__tests__/helpers/uploads";
import { jsonResponse, mockFetch } from "@/__tests__/helpers/fetch";
import { mockXhr } from "@/__tests__/helpers/xhr";
import { isLoggedIn, userId } from "@/scripts/authentication/authState";

/** A stand-in for tus-js-client's `Upload`: records what it was given and what was asked of it. */
const tus = vi.hoisted(() => {
  class FakeUpload {
    static instances: FakeUpload[] = [];
    static previous: unknown[] = [];
    static terminate = vi.fn<(url: string, options: unknown) => Promise<void>>(() =>
      Promise.resolve()
    );
    url: string | null = null;
    started = false;
    resumedFrom: unknown = null;
    abort = vi.fn<(terminate?: boolean) => Promise<void>>(() => Promise.resolve());

    constructor(
      readonly file: File,
      readonly options: Record<string, unknown>
    ) {
      FakeUpload.instances.push(this);
    }

    findPreviousUploads() {
      return Promise.resolve(FakeUpload.previous);
    }

    resumeFromPreviousUpload(previous: unknown) {
      this.resumedFrom = previous;
    }

    start() {
      this.started = true;
    }
  }
  return {
    Upload: FakeUpload,
    defaultOptions: { fingerprint: async (file: File) => `tus-br-${file.name}` }
  };
});
vi.mock("tus-js-client", () => tus);

const SESSION = "https://api.test/upload/chunked/0123456789abcdef01234567";

/** A File that reports `size` bytes without holding them. */
const bigFile = (name = "film.mkv", size = Limits.Upload.chunkedFromBytes) => {
  const file = new File([], name, { type: "video/x-matroska" });
  Object.defineProperty(file, "size", { value: size });
  return file;
};

const response = (status: number, body = "", statusText = "") => ({
  getStatus: () => status,
  getBody: () => body,
  getHeader: () => undefined,
  getUnderlyingObject: () => ({ statusText })
});

const tusError = (method: string, status?: number, body = "", statusText = "") =>
  Object.assign(new Error("tus: failed"), {
    originalRequest: { getMethod: () => method },
    originalResponse: status === undefined ? null : response(status, body, statusText)
  }) as unknown as DetailedError;

const previous = (visibility: string, creationTime: string): PreviousUpload => ({
  size: Limits.Upload.chunkedFromBytes,
  metadata: { filename: "film.mkv", visibility },
  creationTime,
  urlStorageKey: `tus::${creationTime}`,
  uploadUrl: SESSION,
  parallelUploadUrls: null
});

/** Starts a chunked upload and waits until tus was asked to start it. */
const send = async (visibility: "public" | "private" = "private", signal?: AbortSignal) => {
  const onProgress = vi.fn();
  const sent = sendUpload(bigFile(), visibility, onProgress, signal);
  sent.catch(() => {});
  await flushPromises();
  const upload = tus.Upload.instances.at(-1)!;
  const options = upload.options as UploadOptions;
  return { sent, onProgress, upload, options };
};

describe("sendUpload in chunks", () => {
  beforeEach(() => {
    tus.Upload.instances = [];
    tus.Upload.previous = [];
    userId.value = "u1";
  });
  afterEach(() => vi.unstubAllGlobals());

  it("sends a file from the threshold with tus, and a smaller one in one request", async () => {
    const requests = mockXhr();
    void sendUpload(bigFile("a.mkv", Limits.Upload.chunkedFromBytes - 1), "private", vi.fn());
    expect(requests).toHaveLength(1);

    const { upload, options } = await send("public");
    expect(upload.started).toBe(true);
    expect(upload.resumedFrom).toBeNull();
    expect(options).toMatchObject({
      endpoint: "https://api.test/upload/chunked",
      chunkSize: Limits.Upload.chunkBytes,
      metadata: { filename: "film.mkv", visibility: "public" },
      removeFingerprintOnSuccess: true
    });
    expect(options.retryDelays!.length).toBeGreaterThan(0);
  });

  it("sends the session cookie with every request", async () => {
    const { options } = await send();
    const xhr = { withCredentials: false };
    await options.onBeforeRequest!({ getUnderlyingObject: () => xhr } as never);
    expect(xhr.withCredentials).toBe(true);
  });

  it("keeps the stored sessions apart per account", async () => {
    const { options } = await send();
    await expect(options.fingerprint!(bigFile(), options)).resolves.toBe("tus-br-film.mkv-u1");
  });

  it("reports progress and resolves with the upload the last chunk answers with", async () => {
    const { sent, onProgress, upload, options } = await send();
    options.onProgress!(25, 100);
    expect(onProgress).toHaveBeenLastCalledWith(0.25);

    upload.url = SESSION;
    const body = JSON.stringify({ message: "File uploaded successfully.", upload: anUpload("u1") });
    options.onSuccess!({ lastResponse: response(201, body) });
    await expect(sent).resolves.toEqual(anUpload("u1"));
  });

  it("looks the upload up when the session was already finished", async () => {
    const fetchMock = mockFetch();
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { upload: anUpload("u2") }));
    const { sent, upload, options } = await send();
    upload.url = SESSION;
    options.onSuccess!({ lastResponse: response(200) });

    await expect(sent).resolves.toEqual(anUpload("u2"));
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.test/upload/0123456789abcdef01234567",
      expect.objectContaining({ method: "GET" })
    );
  });

  it("fails when that lookup fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchMock = mockFetch();
    fetchMock
      .mockResolvedValueOnce(jsonResponse(404, { error: "Upload not found." }))
      .mockRejectedValueOnce(new TypeError("Failed to fetch"));

    const first = await send();
    first.upload.url = SESSION;
    first.options.onSuccess!({ lastResponse: response(200) });
    await expect(first.sent).rejects.toMatchObject({ message: "Upload not found.", status: 404 });

    const second = await send();
    second.upload.url = SESSION;
    second.options.onSuccess!({ lastResponse: response(200) });
    await expect(second.sent).rejects.toMatchObject({ status: 0, cancelled: false });
  });

  it("resumes the newest stored session with the same visibility", async () => {
    const newest = previous("private", "2026-12-19T10:00:00.000Z");
    tus.Upload.previous = [
      previous("private", "2026-12-18T10:00:00.000Z"),
      newest,
      previous("public", "2026-12-19T11:00:00.000Z")
    ];
    const { upload } = await send("private");

    expect(upload.resumedFrom).toBe(newest);
    expect(upload.started).toBe(true);
  });

  it("starts afresh when only a session with another visibility is stored", async () => {
    tus.Upload.previous = [previous("public", "2026-12-19T11:00:00.000Z")];
    const { upload } = await send("private");

    expect(upload.resumedFrom).toBeNull();
    expect(upload.started).toBe(true);
  });

  describe("cancelling", () => {
    it("deletes the session and rejects as cancelled", async () => {
      const controller = new AbortController();
      const { sent, upload } = await send("private", controller.signal);
      upload.abort.mockRejectedValueOnce(new Error("tus: failed to terminate upload"));
      controller.abort();

      await expect(sent).rejects.toMatchObject({ message: "Cancelled", cancelled: true });
      expect(upload.abort).toHaveBeenCalledWith(true);
    });

    it("doesn't start when cancelled while stored sessions are looked up", async () => {
      let lookedUp!: (previous: unknown[]) => void;
      vi.spyOn(tus.Upload.prototype, "findPreviousUploads").mockReturnValueOnce(
        new Promise((resolve) => (lookedUp = resolve))
      );
      const controller = new AbortController();
      const sent = sendUpload(bigFile(), "private", vi.fn(), controller.signal);
      sent.catch(() => {});
      await vi.waitFor(() => expect(tus.Upload.instances).toHaveLength(1));
      controller.abort();
      lookedUp([]);
      await flushPromises();

      await expect(sent).rejects.toMatchObject({ cancelled: true });
      expect(tus.Upload.instances[0].started).toBe(false);
    });

    it("sends nothing when cancelled before tus loaded", async () => {
      const controller = new AbortController();
      const sent = sendUpload(bigFile(), "private", vi.fn(), controller.signal);
      controller.abort();

      await expect(sent).rejects.toMatchObject({ cancelled: true });
      expect(tus.Upload.instances).toHaveLength(0);
    });
  });

  describe("failures", () => {
    it("reject with the API's error, its status and the session to discard", async () => {
      const { sent, upload, options } = await send();
      upload.url = SESSION;
      const body = JSON.stringify({ error: "This file type isn't supported." });
      options.onError!(tusError("PATCH", 415, body));

      await expect(sent).rejects.toEqual(new UploadError("This file type isn't supported."));
      await expect(sent).rejects.toMatchObject({ status: 415, sessionUrl: SESSION });
    });

    it("fall back to the status text when the answer isn't the API's JSON", async () => {
      const { sent, options } = await send();
      options.onError!(tusError("POST", 413, "<html>Too large</html>", "Payload Too Large"));

      await expect(sent).rejects.toThrow("Upload failed: Payload Too Large");
      await expect(sent).rejects.toMatchObject({ sessionUrl: "" });
    });

    it("tell the client about an ended session", async () => {
      const listener = vi.fn();
      onSessionRefused(listener);
      const { sent, options } = await send();
      const body = JSON.stringify({ error: "You must be logged in to perform this action." });
      options.onError!(tusError("PATCH", 403, body));

      await expect(sent).rejects.toThrow("You must be logged in to perform this action.");
      expect(listener).toHaveBeenCalledWith(Endpoints.Uploads.chunked);
    });

    it("without an answer check the session, and keep the session to resume", async () => {
      isLoggedIn.value = true;
      const fetchMock = mockFetch();
      fetchMock.mockResolvedValueOnce(
        jsonResponse(200, { _id: "0123456789abcdef01234567", email: "me@example.com" })
      );
      const { sent, upload, options } = await send();
      upload.url = SESSION;
      options.onError!(tusError("PATCH"));

      await expect(sent).rejects.toMatchObject({
        message: "Error connecting to server",
        status: 0,
        sessionUrl: SESSION
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
  });

  it.each([
    ["the session cap's 409 on POST", "POST", 409, false],
    ["a wrong offset's 409 on PATCH", "PATCH", 409, true],
    ["a locked session's 423", "DELETE", 423, true],
    ["a 413", "POST", 413, false],
    ["a 415", "PATCH", 415, false],
    ["a 5xx", "PATCH", 502, true],
    ["no answer", "PATCH", undefined, true]
  ])("%s: retried %s", async (_name, method, status, retried) => {
    const { options } = await send();
    expect(options.onShouldRetry!(tusError(method, status), 0, options)).toBe(retried);
  });

  it("doesn't retry while the browser is offline", async () => {
    const { options } = await send();
    const onLine = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    expect(options.onShouldRetry!(tusError("PATCH", 502), 0, options)).toBe(false);
    onLine.mockRestore();
  });
});

describe("discardChunked", () => {
  it("deletes the session with the session cookie, and lets a failure go", async () => {
    await discardChunked(SESSION);
    expect(tus.Upload.terminate).toHaveBeenCalledWith(
      SESSION,
      expect.objectContaining({ onBeforeRequest: expect.any(Function) })
    );

    tus.Upload.terminate.mockRejectedValueOnce(new Error("tus: failed to terminate upload"));
    await expect(discardChunked(SESSION)).resolves.toBeUndefined();
  });
});
