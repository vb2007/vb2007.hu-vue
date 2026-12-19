import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import AdminOauthClients from "@/components/features/admin/AdminOauthClients.vue";
import { Messages } from "@/constants/messages";
import type { AdminOauthClient } from "@/types/api/admin";
import { deferResponse, jsonResponse, mockFetch } from "@/__tests__/helpers/fetch";

const client = (id: string, overrides: Partial<AdminOauthClient> = {}): AdminOauthClient => ({
  id,
  name: id.toUpperCase(),
  redirectUris: [],
  scopes: ["read"],
  accountStatus: false,
  source: "database",
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
  ...overrides
});

const listing = (...clients: AdminOauthClient[]) => jsonResponse(200, { clients });

const key = (wrapper: VueWrapper, label: string) =>
  wrapper.findAll("button").find((button) => button.attributes("aria-label") === label)!;

const buttonNamed = (wrapper: VueWrapper, name: string) =>
  wrapper.findAll("button").find((button) => button.text() === name)!;

const field = (wrapper: VueWrapper, label: string) =>
  wrapper.find(
    `#${wrapper
      .findAll("label")
      .find((each) => each.text().startsWith(label))!
      .attributes("for")}`
  );

/** Opens a row's rotate confirmation and confirms it with `secret` as the answer, then the reload. */
const rotate = async (
  wrapper: VueWrapper,
  fetchMock: ReturnType<typeof mockFetch>,
  id: string,
  secret: string
) => {
  await key(wrapper, `Rotate ${id.toUpperCase()}'s secret`).trigger("click");
  fetchMock.mockResolvedValueOnce(jsonResponse(200, { secret }));
  fetchMock.mockResolvedValueOnce(listing(client("app"), client("other")));
  await wrapper.find(".client__confirm").trigger("submit");
  await flushPromises();
};

enableAutoUnmount(afterEach);

describe("AdminOauthClients", () => {
  let fetchMock: ReturnType<typeof mockFetch>;

  beforeEach(() => {
    fetchMock = mockFetch();
    vi.spyOn(console, "error").mockImplementation(() => {});
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
  });

  it("loads the clients, counting them", async () => {
    const { respond } = deferResponse(fetchMock);
    const wrapper = mount(AdminOauthClients);
    await flushPromises();
    expect(wrapper.text()).toContain("Loading the OAuth clients…");
    expect(wrapper.find(".readout").exists()).toBe(false);

    respond(listing(client("app"), client("env-app", { source: "env" })));
    await flushPromises();
    expect(String(fetchMock.mock.calls[0][0])).toBe("https://api.test/admin/oauth-clients");
    expect(wrapper.find(".readout").text()).toBe("2 clients");
    expect(wrapper.findAll("h3").map((name) => name.text())).toEqual(["APP", "ENV-APP"]);
  });

  it("says when there are none, or when the list fails", async () => {
    fetchMock.mockResolvedValueOnce(listing());
    const empty = mount(AdminOauthClients);
    await flushPromises();
    expect(empty.text()).toContain("No OAuth clients yet.");
    expect(empty.find(".readout").text()).toBe("0 clients");

    fetchMock.mockResolvedValueOnce(jsonResponse(500, {}));
    const failed = mount(AdminOauthClients);
    await flushPromises();
    expect(failed.find("[role='alert']").text()).toBe(`${Messages.Admin.oauthClientsFailed}: 500`);
    expect(failed.text()).not.toContain("No OAuth clients yet.");
    expect(failed.find(".readout").exists()).toBe(false);
  });

  it("drops an older load's answer once a newer one started", async () => {
    const first = deferResponse(fetchMock, { ignoreAbort: true });
    const wrapper = mount(AdminOauthClients);
    await flushPromises();
    await buttonNamed(wrapper, "Create a client").trigger("click");
    await field(wrapper, "Client id").setValue("app");
    await field(wrapper, "Name").setValue("APP");
    fetchMock.mockResolvedValueOnce(jsonResponse(201, { client: client("app"), secret: "s3cret" }));
    fetchMock.mockResolvedValueOnce(listing(client("app")));
    await wrapper.find(".client-form").trigger("submit");
    await flushPromises();

    first.respond(listing(client("stale")));
    await flushPromises();
    expect(wrapper.findAll("h3").map((name) => name.text())).toEqual(["APP"]);
  });

  it("counts one client in the singular", async () => {
    fetchMock.mockResolvedValueOnce(listing(client("app")));
    const wrapper = mount(AdminOauthClients);
    await flushPromises();
    expect(wrapper.find(".readout").text()).toBe("1 client");
  });

  it("creates a client and shows its secret once, until it's saved", async () => {
    fetchMock.mockResolvedValueOnce(listing());
    const wrapper = mount(AdminOauthClients, { attachTo: document.body });
    await flushPromises();

    await buttonNamed(wrapper, "Create a client").trigger("click");
    await buttonNamed(wrapper, "Cancel").trigger("click");
    await flushPromises();
    expect(document.activeElement).toBe(buttonNamed(wrapper, "Create a client").element);

    await buttonNamed(wrapper, "Create a client").trigger("click");
    await field(wrapper, "Client id").setValue("app");
    await field(wrapper, "Name").setValue("APP");
    fetchMock.mockResolvedValueOnce(jsonResponse(201, { client: client("app"), secret: "s3cret" }));
    fetchMock.mockResolvedValueOnce(listing(client("app")));
    await wrapper.find(".client-form").trigger("submit");
    await flushPromises();

    const panel = wrapper.find(".token");
    expect(panel.find("h2").text()).toBe("Secret for APP");
    expect(document.activeElement).toBe(panel.find("h2").element);
    expect(panel.find(".token__value").text()).toBe("Secret: s3cret");
    expect(panel.text()).toContain("app: " + Messages.Admin.oauthClientSecretNote);
    expect(panel.text()).toContain("Copy it now: it won't be shown again.");
    expect(panel.text()).toContain("The API keeps only its hash");
    expect(wrapper.find(".client-form").exists()).toBe(false);

    await buttonNamed(wrapper, "Copy secret").trigger("click");
    await flushPromises();
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith("s3cret");
    expect(panel.find("[role='status']").text()).toBe("Secret copied.");

    await buttonNamed(wrapper, "I've saved it").trigger("click");
    await flushPromises();
    expect(wrapper.find(".token").exists()).toBe(false);
    expect(document.activeElement).toBe(buttonNamed(wrapper, "Create a client").element);
  });

  it("shows one secret per client: rotating again replaces it, another client's goes above", async () => {
    fetchMock.mockResolvedValueOnce(listing(client("app"), client("other")));
    const wrapper = mount(AdminOauthClients, { attachTo: document.body });
    await flushPromises();

    await rotate(wrapper, fetchMock, "app", "first");
    await rotate(wrapper, fetchMock, "app", "second");
    await rotate(wrapper, fetchMock, "other", "third");
    expect(wrapper.findAll(".token h2").map((title) => title.text())).toEqual([
      "New secret for OTHER",
      "New secret for APP"
    ]);
    expect(wrapper.findAll(".token__text").map((secret) => secret.text())).toEqual([
      "third",
      "second"
    ]);

    // Saving one moves the focus to the next.
    await wrapper.findAll(".token button").at(-1)!.trigger("click");
    await flushPromises();
    expect(document.activeElement).toBe(wrapper.find(".token h2").element);
  });

  it("drops a deleted client's secret and says so, then reloads", async () => {
    fetchMock.mockResolvedValueOnce(listing(client("app"), client("other")));
    const wrapper = mount(AdminOauthClients, { attachTo: document.body });
    await flushPromises();
    await rotate(wrapper, fetchMock, "app", "s3cret");

    await key(wrapper, "Delete APP").trigger("click");
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { message: "The client is deleted." }));
    fetchMock.mockResolvedValueOnce(listing(client("other")));
    await wrapper.find(".client__confirm").trigger("submit");
    await flushPromises();

    expect(wrapper.find(".token").exists()).toBe(false);
    const notice = wrapper.find(".notice");
    expect(notice.text()).toBe("The client is deleted.");
    expect(notice.classes()).toContain("status--success");
    expect(document.activeElement).toBe(notice.element);
    expect(wrapper.findAll("h3").map((name) => name.text())).toEqual(["OTHER"]);

    // A new action clears the notice.
    await key(wrapper, "Edit OTHER").trigger("click");
    expect(wrapper.find(".notice").exists()).toBe(false);
  });

  it("reports a save, and a change made elsewhere, then reloads", async () => {
    fetchMock.mockResolvedValueOnce(listing(client("app")));
    const wrapper = mount(AdminOauthClients);
    await flushPromises();

    await key(wrapper, "Edit APP").trigger("click");
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, { client: client("app", { name: "Renamed" }) })
    );
    fetchMock.mockResolvedValueOnce(listing(client("app", { name: "Renamed" })));
    await wrapper.find(".client-form").trigger("submit");
    await flushPromises();
    expect(wrapper.find(".notice").text()).toBe(Messages.Admin.oauthClientSaved("Renamed"));
    expect(wrapper.find("h3").text()).toBe("Renamed");

    await key(wrapper, "Rotate Renamed's secret").trigger("click");
    fetchMock.mockResolvedValueOnce(jsonResponse(409, { error: "Read-only." }));
    fetchMock.mockResolvedValueOnce(listing(client("app", { source: "env" })));
    await wrapper.find(".client__confirm").trigger("submit");
    await flushPromises();
    expect(wrapper.find(".notice").text()).toBe("Read-only.");
    expect(wrapper.find(".notice").classes()).toContain("status--info");
    expect(wrapper.findAll("button").map((button) => button.text())).toEqual(["Create a client"]);
  });
});
