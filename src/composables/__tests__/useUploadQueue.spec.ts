import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { flushPromises } from "@vue/test-utils";
import { SIGNED_LINK_REFRESH_LEAD_MS } from "@/composables/useSignedLinkRefresh";
import { PARALLEL_UPLOADS, useUploadQueue } from "@/composables/useUploadQueue";
import type { UploadUsage } from "@/types/api/uploads";
import { isLoggedIn } from "@/scripts/authentication/authState";
import { deferResponse, jsonResponse, mockFetch } from "@/__tests__/helpers/fetch";
import { mountComposable } from "@/__tests__/helpers/host";
import { aFile, anUpload, someUsage } from "@/__tests__/helpers/uploads";
import { mockXhr, type FakeXhr } from "@/__tests__/helpers/xhr";
import { discardChunked, sendUpload, UploadError } from "@/scripts/uploads/upload";

vi.mock("@/scripts/uploads/upload", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/scripts/uploads/upload")>();
  return { ...actual, sendUpload: vi.fn(actual.sendUpload), discardChunked: vi.fn() };
});

const MB = 1024 * 1024;

describe("useUploadQueue", () => {
  let requests: FakeXhr[];
  let onUploaded: ReturnType<typeof vi.fn>;
  let onRefused: ReturnType<typeof vi.fn>;
  const usage = ref<UploadUsage | null>(null);

  const mountQueue = () => mountComposable(() => useUploadQueue(usage, onUploaded, onRefused));

  beforeEach(() => {
    requests = mockXhr();
    onUploaded = vi.fn();
    onRefused = vi.fn();
    usage.value = someUsage();
  });

  it(`uploads ${PARALLEL_UPLOADS} at a time and starts the next when one lands`, async () => {
    const { api } = mountQueue();
    api.add([aFile("a.png"), aFile("b.png"), aFile("c.png")], "public");

    expect(api.items.value.map((item) => item.status)).toEqual([
      "uploading",
      "uploading",
      "queued"
    ]);
    expect(requests).toHaveLength(2);
    expect(requests[0].body!.get("visibility")).toBe("public");

    requests[0].progress(50, 100);
    expect(api.items.value[0].progress).toBe(0.5);

    requests[0].respond(201, { upload: anUpload("a") });
    await flushPromises();

    expect(api.items.value[0]).toMatchObject({
      status: "done",
      progress: 1,
      result: anUpload("a")
    });
    expect(onUploaded).toHaveBeenCalledWith(anUpload("a"));
    expect(api.items.value[2].status).toBe("uploading");
    expect(requests).toHaveLength(3);
    expect(api.hasFinished.value).toBe(true);
  });

  it("rejects files the pre-check turns down without sending them", () => {
    const { api } = mountQueue();
    api.add([aFile("page.html", 10, "text/html")], "private");

    expect(api.items.value[0]).toMatchObject({
      status: "rejected",
      error: "This file type isn't supported."
    });
    expect(requests).toHaveLength(0);
  });

  it("counts queued files against the quota", () => {
    usage.value = someUsage({ usedBytes: 90 * MB, maxFileSizeBytes: 100 * MB });
    const { api } = mountQueue();
    api.add([aFile("a.png", 6 * MB), aFile("b.png", 6 * MB)], "private");

    expect(api.items.value.map((item) => item.status)).toEqual(["uploading", "rejected"]);
  });

  it("counts queued files against the upload cap", () => {
    usage.value = someUsage({ count: 7, maxCount: 10 });
    const { api } = mountQueue();
    api.add([aFile("a.png"), aFile("b.png"), aFile("c.png"), aFile("d.png")], "private");

    expect(api.items.value.map((item) => item.status)).toEqual([
      "uploading",
      "uploading",
      "queued",
      "failed"
    ]);
    expect(api.items.value[3].error).toBe(
      "An account can have at most 10 uploads: delete one first."
    );
    expect(requests).toHaveLength(2);
  });

  it("keeps a file refused for the upload cap retryable, so it goes once uploads are deleted", () => {
    usage.value = someUsage({ count: 10, maxCount: 10 });
    const { api } = mountQueue();
    api.add([aFile("a.png")], "private");
    const [item] = api.items.value;

    expect(item).toMatchObject({ status: "failed", error: /^An account can have at most 10/ });
    api.retry(item.id);
    expect(api.items.value[0].status).toBe("failed");
    expect(requests).toHaveLength(0);

    usage.value = someUsage({ count: 9, maxCount: 10 });
    api.retry(item.id);
    expect(api.items.value[0]).toMatchObject({ status: "uploading", error: "" }); // Refused here, not by the API, so nothing asks for usage again.
    expect(onRefused).not.toHaveBeenCalled();
  });

  it("asks for usage again for a file over the limit, and keeps it retryable for a raised one", () => {
    usage.value = someUsage({ maxFileSizeBytes: 10 * MB });
    const { api } = mountQueue();
    api.add([aFile("big.png", 20 * MB), aFile("huge.png", 40 * MB), aFile("a.png")], "private");

    expect(api.items.value.map((item) => item.status)).toEqual(["failed", "failed", "uploading"]);
    expect(api.items.value[0].error).toBe("The file is over the limit of 10 MB.");
    expect(onRefused).toHaveBeenCalledOnce();

    // A retry against the same limit is refused again, and asks for usage again.
    api.retry(api.items.value[0].id);
    expect(api.items.value[0].status).toBe("failed");
    expect(onRefused).toHaveBeenCalledTimes(2);

    // Nothing goes by itself once the limit is raised: only the retried file, once.
    usage.value = someUsage({ maxFileSizeBytes: 30 * MB });
    expect(requests).toHaveLength(1);
    api.retry(api.items.value[0].id);
    expect(onRefused).toHaveBeenCalledTimes(2);
    api.retry(api.items.value[1].id);
    expect(onRefused).toHaveBeenCalledTimes(3);
    expect(api.items.value.map((item) => item.status)).toEqual([
      "uploading",
      "failed",
      "uploading"
    ]);
    expect(api.items.value[1].error).toBe("The file is over the limit of 30 MB.");
    expect(requests).toHaveLength(2);
  });

  it("doesn't ask for usage again when every file fits", () => {
    const { api } = mountQueue();
    api.add([aFile("a.png")], "private");
    expect(onRefused).not.toHaveBeenCalled();
  });

  it("rejects an empty file even before usage is known", () => {
    usage.value = null;
    const { api } = mountQueue();
    api.add([aFile("a.png", 0)], "private");

    expect(api.items.value[0]).toMatchObject({ status: "rejected", error: "This file is empty." });
  });

  it.each([409, 413])(
    "asks for usage again after the API's %i, but not other failures",
    async (status) => {
      const { api } = mountQueue();
      api.add([aFile("a.png"), aFile("b.png")], "private");
      requests[0].respond(status, { error: "No." });
      requests[1].respond(415, { error: "This file type isn't supported." });
      await flushPromises();

      expect(api.items.value.map((item) => item.status)).toEqual(["failed", "failed"]);
      expect(onRefused).toHaveBeenCalledTimes(1);
    }
  );

  it("keeps the API's error on a failed upload, and retries it", async () => {
    const { api } = mountQueue();
    api.add([aFile("a.png")], "private");
    requests[0].respond(413, { error: "This upload would go over your storage quota." });
    await flushPromises();

    expect(api.items.value[0]).toMatchObject({
      status: "failed",
      error: "This upload would go over your storage quota."
    });
    expect(onUploaded).not.toHaveBeenCalled();
    expect(onRefused).toHaveBeenCalledTimes(1);

    api.retry(api.items.value[0].id);
    expect(api.items.value[0]).toMatchObject({ status: "uploading", error: "" });
    expect(requests).toHaveLength(2);
    expect(onRefused).toHaveBeenCalledTimes(1);
  });

  it("fails an upload whose connection dropped because the session ended with the login message", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    isLoggedIn.value = true;
    mockFetch().mockResolvedValueOnce(
      jsonResponse(403, { error: "You must be logged in to perform this action." })
    );
    const { api } = mountQueue();
    api.add([aFile("a.png", 2 * MB)], "private");
    requests[0].fail();
    await flushPromises();

    expect(api.items.value[0]).toMatchObject({
      status: "failed",
      error: "You must be logged in to perform this action."
    });
    // Logged out, there's no usage to ask for.
    expect(onRefused).not.toHaveBeenCalled();
  });

  it("rejects a retry the pre-check now says no to, e.g. once the quota filled up", async () => {
    // The session check after the dropped connection finds the session alive.
    isLoggedIn.value = true;
    mockFetch().mockResolvedValueOnce(
      jsonResponse(200, { _id: "0123456789abcdef01234567", email: "me@example.com" })
    );
    const { api } = mountQueue();
    api.add([aFile("a.png", 2 * MB)], "private");
    requests[0].fail();
    await flushPromises();
    expect(api.items.value[0]).toMatchObject({
      status: "failed",
      error: "Error connecting to server"
    });
    // The API's early 413 can read as a dropped connection, so the limits are asked for again.
    expect(onRefused).toHaveBeenCalledOnce();

    usage.value = someUsage({ usedBytes: 99 * MB });
    api.retry(api.items.value[0].id);

    expect(api.items.value[0]).toMatchObject({
      status: "rejected",
      error: "This upload would go over your storage quota."
    });
  });

  it("takes a file off the list", () => {
    const { api } = mountQueue();
    api.add([aFile("page.html", 10, "text/html"), aFile("a.png")], "private");
    api.dismiss(api.items.value[0].id);

    expect(api.items.value.map((item) => item.file.name)).toEqual(["a.png"]);
  });

  it("deletes a failed chunked upload's session once its file is taken off, and resumes it until then", async () => {
    const session = "https://api.test/upload/chunked/0123456789abcdef01234567";
    const dropped = () => new UploadError("Error connecting to server", false, 0, session);
    vi.mocked(sendUpload).mockRejectedValueOnce(dropped()).mockRejectedValueOnce(dropped());
    const { api } = mountQueue();
    api.add([aFile("a.png"), aFile("b.png"), aFile("c.png")], "private");
    await flushPromises();
    expect(api.items.value.map((item) => item.sessionUrl)).toEqual([session, session, ""]);

    // A retry starts clean: a resumed upload that fails again reports its session again.
    api.retry(api.items.value[0].id);
    expect(api.items.value[0]).toMatchObject({ status: "uploading", sessionUrl: "" });
    requests[0].respond(201, { upload: anUpload("c") });
    requests[1].respond(201, { upload: anUpload("a") });
    await flushPromises();

    api.dismiss(api.items.value[1].id);
    expect(discardChunked).toHaveBeenCalledOnce();
    expect(discardChunked).toHaveBeenCalledWith(session);
    api.clearFinished();
    expect(discardChunked).toHaveBeenCalledOnce();
    expect(api.items.value).toEqual([]);
  });

  it("deletes a chunked upload's session after a retry the pre-check refused, and failed ones on leaving", async () => {
    const session = "https://api.test/upload/chunked/0123456789abcdef01234567";
    const dropped = () => new UploadError("Error connecting to server", false, 0, session);
    vi.mocked(sendUpload).mockRejectedValueOnce(dropped()).mockRejectedValueOnce(dropped());
    const { api, wrapper } = mountQueue();
    api.add([aFile("a.png", 2 * MB), aFile("b.png", 2 * MB)], "private");
    await flushPromises();

    usage.value = someUsage({ usedBytes: 99 * MB });
    api.retry(api.items.value[0].id);
    expect(api.items.value[0].status).toBe("rejected");
    api.dismiss(api.items.value[0].id);
    expect(discardChunked).toHaveBeenCalledOnce();

    wrapper.unmount();
    expect(discardChunked).toHaveBeenCalledTimes(2);
  });

  it("cancels an upload in flight and one still waiting", async () => {
    const { api } = mountQueue();
    api.add([aFile("a.png"), aFile("b.png"), aFile("c.png")], "private");
    const [a, b, c] = api.items.value;

    api.cancel(c.id);
    expect(api.items.value[2].status).toBe("cancelled");

    api.cancel(a.id);
    await flushPromises();
    expect(api.items.value[0]).toMatchObject({ status: "cancelled", error: "" });

    // Cancelling one that already finished does nothing.
    requests[1].respond(201, { upload: anUpload("b") });
    await flushPromises();
    api.cancel(b.id);
    expect(api.items.value[1].status).toBe("done");
  });

  it("clears finished files and keeps the ones still going", async () => {
    const { api } = mountQueue();
    api.add([aFile("a.png"), aFile("b.png"), aFile("c.png")], "private");
    requests[0].respond(201, { upload: anUpload("a") });
    await flushPromises();

    api.clearFinished();
    expect(api.items.value.map((item) => item.file.name)).toEqual(["b.png", "c.png"]);
    expect(api.hasFinished.value).toBe(false);
  });

  it("aborts uploads still running when it goes away", async () => {
    const { api, wrapper } = mountQueue();
    api.add([aFile("a.png")], "private");
    wrapper.unmount();
    await flushPromises();

    expect(api.items.value[0].status).toBe("cancelled");
  });

  describe("signed links of finished private files", () => {
    let fetchMock: ReturnType<typeof mockFetch>;
    const NOW = Date.UTC(2026, 10, 6, 12);
    const signedFor = (id: string, minutes: number) =>
      anUpload(id, {
        url: `https://cdn.test/${id}.png?expires=${NOW / 1000 + minutes * 60}&sig=x`
      });

    /** When a link signed at `NOW` for an hour is due for a new one. */
    const DUE = 60 * 60_000 - SIGNED_LINK_REFRESH_LEAD_MS;
    const focus = () => window.dispatchEvent(new Event("focus"));

    /** Queues still listening for focus, unmounted after each test. */
    let mountedQueues: ReturnType<typeof mountQueue>[] = [];

    /** Two private files (`b` expiring later) and a public one, uploaded and done. */
    const finish = async (bMinutes = 90) => {
      const mounted = mountQueue();
      mountedQueues.push(mounted);
      mounted.api.add([aFile("a.png"), aFile("b.png")], "private");
      requests[0].respond(201, { upload: signedFor("a", 60) });
      requests[1].respond(201, { upload: signedFor("b", bMinutes) });
      await flushPromises();
      mounted.api.add([aFile("c.png")], "public");
      requests[2].respond(201, { upload: anUpload("c", { visibility: "public" }) });
      await flushPromises();
      return mounted;
    };

    beforeEach(() => {
      fetchMock = mockFetch();
      vi.spyOn(console, "error").mockImplementation(() => {});
      vi.useFakeTimers({ now: NOW });
    });

    afterEach(() => {
      mountedQueues.forEach(({ wrapper }) => wrapper.unmount());
      mountedQueues = [];
      vi.useRealTimers();
    });

    it("are renewed before they expire, each when it's due", async () => {
      const { api } = await finish();
      fetchMock.mockResolvedValueOnce(jsonResponse(200, { upload: signedFor("a", 120) }));

      vi.advanceTimersByTime(DUE);
      await flushPromises();

      expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([
        "https://api.test/upload/a"
      ]);
      expect(api.items.value.map((item) => item.result!.url)).toEqual([
        signedFor("a", 120).url,
        signedFor("b", 90).url,
        anUpload("c").url
      ]);
    });

    it("say plainly when a file is gone or its link won't be renewed, and stop asking", async () => {
      const { api } = await finish(60);
      fetchMock
        .mockResolvedValueOnce(jsonResponse(404, { error: "There is no such upload." }))
        .mockResolvedValueOnce(
          jsonResponse(403, { error: "You must be logged in to perform this action." })
        );

      vi.advanceTimersByTime(DUE);
      await flushPromises();
      expect(api.items.value[0].linkError).toBe(
        "This file was deleted, so its link no longer works."
      );
      expect(api.items.value[1].linkError).toBe(
        "This link couldn't be renewed. Copy it from Your uploads instead."
      );

      vi.advanceTimersByTime(120 * 60_000);
      focus();
      await flushPromises();
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it("are asked for again on the next return after a dropped connection or a server fault", async () => {
      const { api } = await finish(60);
      fetchMock
        .mockRejectedValueOnce(new TypeError("Failed to fetch"))
        .mockResolvedValueOnce(jsonResponse(502, {}));

      vi.advanceTimersByTime(DUE);
      await flushPromises();
      expect(api.items.value.map((item) => item.linkError)).toEqual(["", "", ""]);

      fetchMock
        .mockResolvedValueOnce(jsonResponse(200, { upload: signedFor("a", 120) }))
        .mockResolvedValueOnce(jsonResponse(200, { upload: signedFor("b", 120) }));
      focus();
      await flushPromises();

      expect(fetchMock).toHaveBeenCalledTimes(4);
      expect(api.items.value[0].result).toEqual(signedFor("a", 120));
      expect(api.items.value[1].result).toEqual(signedFor("b", 120));
    });

    it("are left alone once the queue goes away mid-renewal", async () => {
      const { api, wrapper } = await finish();
      deferResponse(fetchMock);

      vi.advanceTimersByTime(DUE);
      mountedQueues = [];
      wrapper.unmount();
      await flushPromises();

      expect(api.items.value[0].result).toEqual(signedFor("a", 60));
      expect(api.items.value[0].linkError).toBe("");
    });
  });
});
