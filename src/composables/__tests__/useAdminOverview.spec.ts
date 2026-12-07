import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAdminOverview } from "@/composables/useAdminOverview";
import { aMailBudget, someStats } from "@/__tests__/helpers/admin";
import { flushPromises } from "@vue/test-utils";
import { deferResponse, jsonResponse, mockFetch } from "@/__tests__/helpers/fetch";
import { mountComposable } from "@/__tests__/helpers/host";
import { SIZE_UNITS } from "@/scripts/utility/sizeUtil";

const { MB, GB } = SIZE_UNITS;

/** Answers each of the overview's two requests by its path, whichever goes out first. */
const answer = (
  fetchMock: ReturnType<typeof mockFetch>,
  answers: { stats: () => Promise<Response>; mailBudget: () => Promise<Response> }
) =>
  fetchMock.mockImplementation((url) =>
    String(url).endsWith("/admin/stats") ? answers.stats() : answers.mailBudget()
  );

describe("useAdminOverview", () => {
  let fetchMock: ReturnType<typeof mockFetch>;

  beforeEach(() => {
    fetchMock = mockFetch();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("loads the site's totals and today's mail together", async () => {
    answer(fetchMock, {
      stats: async () => jsonResponse(200, someStats()),
      mailBudget: async () => jsonResponse(200, aMailBudget())
    });
    const { stats, mailBudget, statsError, mailBudgetError, isLoading, load } = useAdminOverview();
    const loading = load();
    expect(isLoading.value).toBe(true);
    await loading;
    expect(isLoading.value).toBe(false);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/admin/stats", {
      method: "GET",
      credentials: "include",
      signal: expect.any(AbortSignal)
    });
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/admin/mail-budget", {
      method: "GET",
      credentials: "include",
      signal: expect.any(AbortSignal)
    });
    expect(stats.value).toEqual(someStats());
    expect(mailBudget.value).toEqual(aMailBudget());
    expect(statsError.value).toBe("");
    expect(mailBudgetError.value).toBe("");
  });

  it("keeps today's mail when the totals fail", async () => {
    answer(fetchMock, {
      stats: async () => jsonResponse(502),
      mailBudget: async () => jsonResponse(200, aMailBudget())
    });
    const { stats, mailBudget, statsError, mailBudgetError, load } = useAdminOverview();
    await load();

    expect(stats.value).toBeNull();
    expect(statsError.value).toMatch(/^Failed to load the site's totals/);
    expect(mailBudget.value).toEqual(aMailBudget());
    expect(mailBudgetError.value).toBe("");
  });

  it("keeps the totals when today's mail fails", async () => {
    answer(fetchMock, {
      stats: async () => jsonResponse(200, someStats()),
      mailBudget: () => Promise.reject(new TypeError("offline"))
    });
    const { stats, mailBudget, statsError, mailBudgetError, load } = useAdminOverview();
    await load();

    expect(stats.value).toEqual(someStats());
    expect(statsError.value).toBe("");
    expect(mailBudget.value).toBeNull();
    expect(mailBudgetError.value).toBe("Error connecting to server");
  });

  it("shows the API's own error", async () => {
    const refusal = { error: "You do not have permission to perform this action." };
    answer(fetchMock, {
      stats: async () => jsonResponse(403, refusal),
      mailBudget: async () => jsonResponse(403, refusal)
    });
    const { statsError, mailBudgetError, load } = useAdminOverview();
    await load();

    expect(statsError.value).toBe(refusal.error);
    expect(mailBudgetError.value).toBe(refusal.error);
  });

  it("drops a load that a newer one replaced", async () => {
    // The first load's two requests wait, and are aborted by the second.
    const first = [deferResponse(fetchMock), deferResponse(fetchMock)];
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { ...someStats(), users: 7 }))
      .mockResolvedValueOnce(jsonResponse(200, aMailBudget({ sentToday: 7 })));
    const { api } = mountComposable(() => useAdminOverview());

    const replaced = api.load();
    await api.load();
    await replaced;
    first.forEach(({ respond }) => respond(jsonResponse(200, someStats())));
    await flushPromises();

    expect(api.stats.value?.users).toBe(7);
    expect(api.mailBudget.value?.sentToday).toBe(7);
    expect(api.statsError.value).toBe("");
    expect(api.mailBudgetError.value).toBe("");
    expect(api.isLoading.value).toBe(false);
  });

  it("saves one setting, shows its answer at once, and loads the figures again without waiting", async () => {
    const settings = { defaultUploadQuotaBytes: 10 * GB, maxFileSizeBytes: 250 * MB };
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, someStats()))
      .mockResolvedValueOnce(jsonResponse(200, aMailBudget()));
    const { stats, savingSetting, settingError, saveSetting, isLoading, load } = useAdminOverview();
    await load();

    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, { message: "Settings updated successfully.", settings })
    );
    const reload = [deferResponse(fetchMock), deferResponse(fetchMock)];
    const saving = saveSetting("maxFileSizeBytes", 250 * MB);
    expect(savingSetting.value).toEqual({ defaultUploadQuotaBytes: false, maxFileSizeBytes: true });
    expect(await saving).toBe(true);

    expect(fetchMock).toHaveBeenNthCalledWith(3, "https://api.test/admin/settings", {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ maxFileSizeBytes: 250 * MB })
    });
    expect(savingSetting.value.maxFileSizeBytes).toBe(false);
    expect(stats.value?.settings).toEqual(settings);
    expect(isLoading.value).toBe(true);

    reload[0]!.respond(jsonResponse(200, { ...someStats(), settings, users: 43 }));
    reload[1]!.respond(jsonResponse(200, aMailBudget()));
    await flushPromises();
    expect(isLoading.value).toBe(false);
    expect(stats.value?.users).toBe(43);
    expect(settingError.value).toEqual({ defaultUploadQuotaBytes: "", maxFileSizeBytes: "" });
  });

  it("sends null to go back to the API's default", async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(200, {
          message: "Settings updated successfully.",
          settings: someStats().settings
        })
      )
      .mockResolvedValueOnce(jsonResponse(200, someStats()))
      .mockResolvedValueOnce(jsonResponse(200, aMailBudget()));
    const { stats, saveSetting } = useAdminOverview();

    // Saved before the figures first arrive: the reload brings them.
    expect(await saveSetting("defaultUploadQuotaBytes", null)).toBe(true);
    expect(fetchMock.mock.calls[0]![1]!.body).toBe(
      JSON.stringify({ defaultUploadQuotaBytes: null })
    );
    await flushPromises();
    expect(stats.value).toEqual(someStats());
  });

  it.each(["limit", "quota"] as const)(
    "takes only the saved key from each answer, the %s's answer coming first",
    async (first) => {
      fetchMock
        .mockResolvedValueOnce(jsonResponse(200, someStats()))
        .mockResolvedValueOnce(jsonResponse(200, aMailBudget()));
      const { stats, saveSetting, load } = useAdminOverview();
      await load();

      const quotaSave = deferResponse(fetchMock);
      const limitSave = deferResponse(fetchMock);
      // The reloads after each wait, and the second aborts the first.
      for (let i = 0; i < 4; i++) deferResponse(fetchMock);
      const saves = {
        quota: saveSetting("defaultUploadQuotaBytes", 20 * GB),
        limit: saveSetting("maxFileSizeBytes", 250 * MB)
      };

      // Each answer was made before the other save was stored, so its other key is the old one.
      const answer = (settings: object) =>
        jsonResponse(200, { message: "Settings updated successfully.", settings });
      const answers = {
        quota: () =>
          quotaSave.respond(
            answer({ defaultUploadQuotaBytes: 20 * GB, maxFileSizeBytes: 100 * MB })
          ),
        limit: () =>
          limitSave.respond(
            answer({ defaultUploadQuotaBytes: 10 * GB, maxFileSizeBytes: 250 * MB })
          )
      };
      const second = first === "limit" ? "quota" : "limit";
      answers[first]();
      await saves[first];
      answers[second]();
      await saves[second];

      expect(stats.value?.settings).toEqual({
        defaultUploadQuotaBytes: 20 * GB,
        maxFileSizeBytes: 250 * MB
      });
    }
  );

  it("counts a saved setting as saved even when the reload after it fails", async () => {
    const settings = { ...someStats().settings, maxFileSizeBytes: 1500000 };
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, someStats()))
      .mockResolvedValueOnce(jsonResponse(200, aMailBudget()));
    const { stats, statsError, saveSetting, load } = useAdminOverview();
    await load();

    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(200, { message: "Settings updated successfully.", settings })
      )
      .mockResolvedValueOnce(jsonResponse(502))
      .mockResolvedValueOnce(jsonResponse(200, aMailBudget()));
    expect(await saveSetting("maxFileSizeBytes", 1500000)).toBe(true);
    await flushPromises();
    expect(stats.value?.settings).toEqual(settings);
    expect(statsError.value).toMatch(/^Failed to load the site's totals/);
  });

  it("shows a refused setting beside it alone, and loads nothing again", async () => {
    const refusal = {
      error:
        "defaultUploadQuotaBytes must be a whole number of bytes from 0, or null to go back to UPLOAD_USER_QUOTA_MB."
    };
    fetchMock.mockResolvedValueOnce(jsonResponse(400, refusal));
    const { savingSetting, settingError, saveSetting } = useAdminOverview();

    expect(await saveSetting("defaultUploadQuotaBytes", 5)).toBe(false);
    expect(settingError.value).toEqual({
      defaultUploadQuotaBytes: refusal.error,
      maxFileSizeBytes: ""
    });
    expect(savingSetting.value.defaultUploadQuotaBytes).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // The next try clears it.
    fetchMock.mockRejectedValueOnce(new TypeError("offline"));
    await saveSetting("defaultUploadQuotaBytes", 6);
    expect(settingError.value.defaultUploadQuotaBytes).toBe("Error connecting to server");
  });

  it("aborts its loads when the page goes away", async () => {
    deferResponse(fetchMock);
    deferResponse(fetchMock);
    const { api, wrapper } = mountComposable(() => useAdminOverview());

    const loading = api.load();
    const signal = fetchMock.mock.calls[0]![1]!.signal!;
    wrapper.unmount();
    await loading;

    expect(signal.aborted).toBe(true);
    expect(api.stats.value).toBeNull();
    expect(api.statsError.value).toBe("");
    expect(api.mailBudgetError.value).toBe("");
  });
});
