import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import AdminOauthClientRow from "@/components/features/admin/AdminOauthClientRow.vue";
import { Messages } from "@/constants/messages";
import type { AdminOauthClient } from "@/types/api/admin";
import { deferResponse, jsonResponse, mockFetch } from "@/__tests__/helpers/fetch";

const client = (overrides: Partial<AdminOauthClient> = {}): AdminOauthClient => ({
  id: "app",
  name: "App",
  redirectUris: ["https://app.example/cb"],
  scopes: ["read", "write"],
  accountStatus: false,
  source: "database",
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
  ...overrides
});

const mountRow = (overrides: Partial<AdminOauthClient> = {}) =>
  mount(AdminOauthClientRow, {
    props: { client: client(overrides) },
    attachTo: document.body
  });

const key = (wrapper: VueWrapper, label: string) =>
  wrapper.findAll("button").find((button) => button.attributes("aria-label") === label)!;

const buttonNamed = (wrapper: VueWrapper, name: string) =>
  wrapper.findAll("button").find((button) => button.text() === name)!;

enableAutoUnmount(afterEach);

describe("AdminOauthClientRow", () => {
  let fetchMock: ReturnType<typeof mockFetch>;

  beforeEach(() => {
    fetchMock = mockFetch();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("shows a database client with its app scopes, dates and keys", () => {
    const wrapper = mountRow({ updatedAt: "2026-12-02T10:00:00.000Z", accountStatus: true });

    expect(wrapper.find("h3").text()).toBe("App");
    expect(wrapper.find(".client__id").text()).toBe("Client id: app");
    expect(wrapper.findAll(".client__uri").map((uri) => uri.text())).toEqual([
      "https://app.example/cb"
    ]);
    expect(wrapper.findAll(".client__scope").map((scope) => scope.text())).toEqual([
      "app:read",
      "app:write"
    ]);
    expect(wrapper.find(".client__head").text()).toContain("Account status");
    expect(wrapper.find(".client__head").text()).not.toContain("Read-only");
    expect(wrapper.find(".client__note").text()).toMatch(/^Created \S.* · changed \S/);
    expect(wrapper.findAll("button").map((button) => button.attributes("aria-label"))).toEqual([
      "Edit App",
      "Rotate App's secret",
      "Delete App"
    ]);
  });

  it("shows an env client read-only, without keys or dates", () => {
    const wrapper = mountRow({
      source: "env",
      redirectUris: [],
      scopes: [],
      createdAt: null,
      updatedAt: null
    });

    expect(wrapper.find(".client__head").text()).toContain("Read-only");
    expect(wrapper.text()).toContain("None: server to server only");
    expect(wrapper.find(".client__note").text()).toBe(
      "Set in the API's environment: change it there, not here."
    );
    expect(wrapper.findAll("button")).toHaveLength(0);
  });

  it("leaves out an unchanged client's change date, and the dates it doesn't have", () => {
    expect(mountRow().find(".client__note").text()).toMatch(/^Created [^·]+$/);
    expect(mountRow({ createdAt: null, updatedAt: null }).find(".client__note").exists()).toBe(
      false
    );
  });

  it("edits in place, then hands the saved client on", async () => {
    const wrapper = mountRow();
    await key(wrapper, "Edit App").trigger("click");
    expect(wrapper.emitted("start")).toHaveLength(1);
    expect(wrapper.find(".client-form").exists()).toBe(true);

    await buttonNamed(wrapper, "Cancel").trigger("click");
    await flushPromises();
    expect(wrapper.find(".client-form").exists()).toBe(false);
    expect(document.activeElement).toBe(key(wrapper, "Edit App").element);

    await key(wrapper, "Edit App").trigger("click");
    const saved = client({ name: "Renamed" });
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { client: saved }));
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(wrapper.emitted("saved")).toEqual([[saved]]);
    expect(wrapper.find(".client-form").exists()).toBe(false);
  });

  it("hands an edit's 404 on as changed", async () => {
    const wrapper = mountRow();
    await key(wrapper, "Edit App").trigger("click");
    fetchMock.mockResolvedValueOnce(jsonResponse(404, { error: "No such client." }));
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(wrapper.emitted("changed")).toEqual([["No such client."]]);
  });

  it("asks before rotating, then hands the new secret on", async () => {
    const wrapper = mountRow();
    await key(wrapper, "Rotate App's secret").trigger("click");
    await flushPromises();

    expect(wrapper.find(".client__confirm-text").text()).toContain(
      "The current one stops working at once"
    );
    expect(document.activeElement).toBe(buttonNamed(wrapper, "Rotate secret").element);

    await wrapper.find("form").trigger("keydown", { key: "Escape" });
    await flushPromises();
    expect(wrapper.find("form").exists()).toBe(false);
    expect(document.activeElement).toBe(key(wrapper, "Rotate App's secret").element);

    await key(wrapper, "Rotate App's secret").trigger("click");
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { secret: "n3w" }));
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(String(fetchMock.mock.calls[0][0])).toBe(
      "https://api.test/admin/oauth-clients/app/secret"
    );
    expect(fetchMock.mock.calls[0][1]!.method).toBe("POST");
    expect(wrapper.emitted("rotated")).toEqual([["n3w"]]);
    expect(wrapper.find("form").exists()).toBe(false);
  });

  it("asks before deleting, naming the app scopes keys lose", async () => {
    const wrapper = mountRow();
    await key(wrapper, "Delete App").trigger("click");

    expect(wrapper.find(".client__confirm-text").text()).toBe(
      "Delete App (app)? Its pending sign-in codes and tokens go with it, and app:read, app:write are removed from every API key that holds them. Apps that use it stop working. It can't be undone."
    );
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { message: "Deleted." }));
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(fetchMock.mock.calls[0][1]!.method).toBe("DELETE");
    expect(String(fetchMock.mock.calls[0][0])).toBe("https://api.test/admin/oauth-clients/app");
    expect(wrapper.emitted("deleted")).toEqual([["Deleted."]]);
  });

  it("words the delete for one app scope, or none", async () => {
    const one = mountRow({ scopes: ["read"] });
    await key(one, "Delete App").trigger("click");
    expect(one.find(".client__confirm-text").text()).toContain(
      "and app:read is removed from every API key that holds it."
    );
    const none = mountRow({ scopes: [] });
    await key(none, "Delete App").trigger("click");
    expect(none.find(".client__confirm-text").text()).toBe(
      "Delete App (app)? Its pending sign-in codes and tokens go with it. Apps that use it stop working. It can't be undone."
    );
  });

  it.each([404, 409])("hands a rotate's %i on as changed", async (status) => {
    const wrapper = mountRow();
    await key(wrapper, "Rotate App's secret").trigger("click");
    fetchMock.mockResolvedValueOnce(jsonResponse(status, { error: "Changed." }));
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(wrapper.emitted("changed")).toEqual([["Changed."]]);
    expect(wrapper.find("form").exists()).toBe(false);
    expect(console.error).not.toHaveBeenCalled();
  });

  it("keeps the confirmation open on another failure, and can't cancel while it works", async () => {
    const wrapper = mountRow();
    await key(wrapper, "Delete App").trigger("click");
    const { respond } = deferResponse(fetchMock);
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(buttonNamed(wrapper, "Deleting").exists()).toBe(true);
    await wrapper.find("form").trigger("keydown", { key: "Escape" });
    expect(wrapper.find("form").exists()).toBe(true);

    respond(jsonResponse(500, {}));
    await flushPromises();
    expect(wrapper.find("[role='alert']").text()).toBe(
      `${Messages.Admin.deleteOauthClientFailed}: 500`
    );
    expect(document.activeElement).toBe(buttonNamed(wrapper, "Delete App").element);

    await buttonNamed(wrapper, "Cancel").trigger("click");
    await flushPromises();
    expect(wrapper.find("form").exists()).toBe(false);
    await key(wrapper, "Delete App").trigger("click");
    expect(wrapper.find("[role='alert']").exists()).toBe(false);
  });
});
