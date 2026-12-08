import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { nextTick } from "vue";
import AdminSiteBoard from "@/components/features/admin/AdminSiteBoard.vue";
import AdminSizeEditor from "@/components/features/admin/AdminSizeEditor.vue";
import MailBudgetMeter from "@/components/features/admin/MailBudgetMeter.vue";
import BaseButton from "@/components/ui/BaseButton.vue";
import { aMailBudget, someStats } from "@/__tests__/helpers/admin";
import { deferResponse, jsonResponse, mockFetch } from "@/__tests__/helpers/fetch";
import { SIZE_UNITS } from "@/scripts/utility/sizeUtil";

const { MB, GB } = SIZE_UNITS;

const ledger = (wrapper: ReturnType<typeof mount>, index: number) =>
  wrapper
    .findAll(".ledger")
    [index]!.findAll(".ledger__row")
    .map((row) => `${row.find("dt").text().replace(/\s+/g, " ")} ${row.find("dd").text()}`);

const headings = (wrapper: ReturnType<typeof mount>) =>
  wrapper.findAll("h3").map((heading) => heading.text());

describe("AdminSiteBoard", () => {
  let fetchMock: ReturnType<typeof mockFetch>;

  beforeEach(() => {
    fetchMock = mockFetch();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("says what's loading until each part answers", async () => {
    // The totals go out first, then today's mail.
    const stats = deferResponse(fetchMock);
    const mail = deferResponse(fetchMock);
    const wrapper = mount(AdminSiteBoard);
    await nextTick();

    expect(wrapper.find("h2").text()).toBe("Site");
    expect(headings(wrapper)).toEqual(["Mail today", "Totals"]);
    expect(wrapper.findAll(".part__note").map((note) => note.text())).toEqual([
      "Loading today's mail…",
      "Loading the site's totals…"
    ]);
    const refresh = wrapper.findComponent(BaseButton);
    expect(refresh.text()).toBe("Refreshing");
    expect(refresh.props("loading")).toBe(true);

    mail.respond(jsonResponse(200, aMailBudget()));
    await flushPromises();
    expect(wrapper.findComponent(MailBudgetMeter).props("budget")).toEqual(aMailBudget());
    expect(wrapper.find(".part__note").text()).toBe("Loading the site's totals…");

    stats.respond(jsonResponse(200, someStats()));
    await flushPromises();
    expect(wrapper.find(".part__note").exists()).toBe(false);
    expect(refresh.text()).toBe("Refresh");
  });

  it("lists the site's totals and upload settings", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, someStats()))
      .mockResolvedValueOnce(jsonResponse(200, aMailBudget()));
    const wrapper = mount(AdminSiteBoard);
    await flushPromises();

    expect(headings(wrapper)).toEqual(["Mail today", "Totals", "Upload settings"]);
    expect(ledger(wrapper, 0)).toEqual([
      "Users 42",
      `Pastes ${(1250).toLocaleString()}`,
      "Short links 35",
      "Uploads 12 public, 68 private 80",
      "Stored All uploads together 500 MB",
      "Sign-ups waiting For their e-mail code 3"
    ]);
    // Each setting on its own ledger, stated exactly, with its editor under it.
    expect([...ledger(wrapper, 1), ...ledger(wrapper, 2)]).toEqual([
      "Default quota For users without their own 10 GB",
      "Default file size limit For users without their own 100 MB"
    ]);
    const editors = wrapper.findAllComponents(AdminSizeEditor);
    expect(editors.map((editor) => editor.props())).toMatchObject([
      { bytes: 10 * GB, isCustom: true, saving: false, minimum: 0 },
      { bytes: 100 * MB, isCustom: true, saving: false, minimum: 1 }
    ]);
    // Their copy names each setting apart.
    const copy = editors.map((editor) => {
      const { saved, resetDone, ...names } = editor.props("texts");
      return { ...names, saved: saved("2 GB"), resetDone: resetDone("10 GB") };
    });
    expect(copy).toEqual([
      {
        form: "Set the default quota",
        field: "New default quota",
        unit: "Default quota unit",
        save: "Save default quota",
        reset: "Use API default quota",
        saved: "Default quota set to 2 GB.",
        resetDone: "Default quota is the API's again: 10 GB."
      },
      {
        form: "Set the default file size limit",
        field: "New default limit",
        unit: "Default limit unit",
        save: "Save default limit",
        reset: "Use API default limit",
        saved: "Default file size limit set to 2 GB.",
        resetDone: "Default file size limit is the API's again: 10 GB."
      }
    ]);
  });

  it("shows each part's failure on its own", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(502))
      .mockResolvedValueOnce(jsonResponse(200, aMailBudget()));
    const wrapper = mount(AdminSiteBoard);
    await flushPromises();

    expect(wrapper.find(".status").text()).toMatch(/^Failed to load the site's totals/);
    expect(wrapper.find(".ledger").exists()).toBe(false);
    expect(headings(wrapper)).toEqual(["Mail today", "Totals"]);
    expect(wrapper.findComponent(MailBudgetMeter).exists()).toBe(true);
  });

  it("keeps the totals when today's mail fails", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, someStats()))
      .mockRejectedValueOnce(new TypeError("offline"));
    const wrapper = mount(AdminSiteBoard);
    await flushPromises();

    expect(wrapper.findAll(".ledger")).toHaveLength(3);
    expect(wrapper.find(".status").text()).toBe("Error connecting to server");
    expect(wrapper.findComponent(MailBudgetMeter).exists()).toBe(false);
  });

  it("refreshes both parts, keeping what's shown until the new figures arrive", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, someStats()))
      .mockRejectedValueOnce(new TypeError("offline"));
    const wrapper = mount(AdminSiteBoard);
    await flushPromises();

    const stats = deferResponse(fetchMock);
    const mail = deferResponse(fetchMock);
    await wrapper.findComponent(BaseButton).trigger("click");
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(wrapper.findAll(".ledger")).toHaveLength(3);

    stats.respond(jsonResponse(200, { ...someStats(), users: 43 }));
    mail.respond(jsonResponse(200, aMailBudget({ sentToday: 13 })));
    await flushPromises();
    expect(ledger(wrapper, 0)[0]).toBe("Users 43");
    expect(wrapper.find(".status").exists()).toBe(false);
    expect(wrapper.findComponent(MailBudgetMeter).props("budget").sentToday).toBe(13);
  });

  it("sets each setting, puts it back on the API's default, and shows a refusal beside it", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, someStats()))
      .mockResolvedValueOnce(jsonResponse(200, aMailBudget()));
    const wrapper = mount(AdminSiteBoard);
    await flushPromises();
    const [quota, perFile] = wrapper.findAll(".setting");

    // The answer's settings, then the reloaded figures.
    const raised = { defaultUploadQuotaBytes: 10 * GB, maxFileSizeBytes: 1500000 };
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(200, { message: "Settings updated successfully.", settings: raised })
      )
      .mockResolvedValueOnce(jsonResponse(200, { ...someStats(), settings: raised }))
      .mockResolvedValueOnce(jsonResponse(200, aMailBudget()));
    await perFile!.find("input").setValue("1500000");
    await perFile!.find("select").setValue("B");
    await perFile!.find("form").trigger("submit");
    await flushPromises();
    expect(fetchMock.mock.calls[2]![1]!.body).toBe(JSON.stringify({ maxFileSizeBytes: 1500000 }));
    expect(fetchMock).toHaveBeenCalledTimes(5);
    expect(ledger(wrapper, 2)).toEqual([
      "Default file size limit For users without their own 1,500,000 bytes"
    ]);
    expect(perFile!.find(".status").text()).toBe("Default file size limit set to 1,500,000 bytes.");

    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(200, {
          message: "Settings updated successfully.",
          settings: someStats().settings
        })
      )
      .mockResolvedValueOnce(jsonResponse(200, someStats()))
      .mockResolvedValueOnce(jsonResponse(200, aMailBudget()));
    await perFile!.findAll("button")[1]!.trigger("click");
    await flushPromises();
    expect(fetchMock.mock.calls[5]![1]!.body).toBe(JSON.stringify({ maxFileSizeBytes: null }));
    expect(perFile!.find(".status").text()).toBe(
      "Default file size limit is the API's again: 100 MB."
    );

    const refusal = { error: "You do not have permission to perform this action." };
    fetchMock.mockResolvedValueOnce(jsonResponse(403, refusal));
    await quota!.find("input").setValue("20");
    await quota!.find("form").trigger("submit");
    await flushPromises();
    expect(fetchMock.mock.calls[8]![1]!.body).toBe(
      JSON.stringify({ defaultUploadQuotaBytes: 20 * GB })
    );
    expect(quota!.find(".status").text()).toBe(refusal.error);
    expect(perFile!.find(".status--error").exists()).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(9);
  });

  it("keeps the settings and a save's line when the reload after it fails", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, someStats()))
      .mockResolvedValueOnce(jsonResponse(200, aMailBudget()));
    const wrapper = mount(AdminSiteBoard);
    await flushPromises();

    const settings = { ...someStats().settings, defaultUploadQuotaBytes: 20 * GB };
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(200, { message: "Settings updated successfully.", settings })
      )
      .mockResolvedValueOnce(jsonResponse(502))
      .mockResolvedValueOnce(jsonResponse(200, aMailBudget()));
    const quota = wrapper.findAll(".setting")[0]!;
    await quota.find("input").setValue("20");
    await quota.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.find(".status--error").text()).toMatch(/^Failed to load the site's totals/);
    expect(headings(wrapper)).toEqual(["Mail today", "Totals", "Upload settings"]);
    expect(ledger(wrapper, 0)).toEqual(["Default quota For users without their own 20 GB"]);
    expect(quota.find(".status--success").text()).toBe("Default quota set to 20 GB.");
  });
});
