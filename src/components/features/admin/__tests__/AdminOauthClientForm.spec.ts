import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import AdminOauthClientForm from "@/components/features/admin/AdminOauthClientForm.vue";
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

const field = (wrapper: VueWrapper, label: string) =>
  wrapper.find(
    `#${wrapper
      .findAll("label")
      .find((each) => each.text().startsWith(label))!
      .attributes("for")}`
  );

const sent = (fetchMock: ReturnType<typeof mockFetch>) => {
  const [url, init] = fetchMock.mock.calls.at(-1)!;
  return { url: String(url), method: init!.method, body: JSON.parse(String(init!.body)) };
};

enableAutoUnmount(afterEach);

describe("AdminOauthClientForm", () => {
  let fetchMock: ReturnType<typeof mockFetch>;

  beforeEach(() => {
    fetchMock = mockFetch();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("registers a client with its lists as typed, and hands on the secret", async () => {
    const wrapper = mount(AdminOauthClientForm, { attachTo: document.body });
    expect(document.activeElement).toBe(field(wrapper, "Client id").element);
    expect(wrapper.text()).toContain(Messages.Admin.oauthAccountStatusHint);

    await field(wrapper, "Client id").setValue(" new-app ");
    await field(wrapper, "Name").setValue(" New app ");
    await field(wrapper, "Redirect URIs").setValue("https://new.example/cb\n\nhttp://localhost/cb");
    await field(wrapper, "Scopes").setValue("read, submit");
    await wrapper.find("input[type='checkbox']").setValue(true);
    const data = { client: client({ id: "new-app" }), secret: "s3cret" };
    fetchMock.mockResolvedValueOnce(jsonResponse(201, data));
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(sent(fetchMock)).toEqual({
      url: "https://api.test/admin/oauth-clients",
      method: "POST",
      body: {
        id: "new-app",
        name: "New app",
        redirectUris: ["https://new.example/cb", "http://localhost/cb"],
        scopes: ["read", "submit"],
        accountStatus: true
      }
    });
    expect(wrapper.emitted("created")).toEqual([[data]]);
  });

  it("sends nothing while a field has a problem, and puts the cursor there", async () => {
    const wrapper = mount(AdminOauthClientForm, { attachTo: document.body });
    await field(wrapper, "Client id").setValue("admin");
    await field(wrapper, "Redirect URIs").setValue("http://app.example/cb");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain(Messages.Admin.oauthClientIdReserved("admin"));
    expect(wrapper.text()).toContain(Messages.Admin.oauthClientNameMissing);
    expect(wrapper.text()).toContain(
      Messages.Admin.oauthRedirectUriInvalid("http://app.example/cb")
    );
    expect(document.activeElement).toBe(field(wrapper, "Client id").element);

    await field(wrapper, "Name").trigger("blur");
    await field(wrapper, "Scopes").setValue("a a");
    await field(wrapper, "Scopes").trigger("blur");
    expect(wrapper.text()).toContain(Messages.Admin.oauthScopeRepeated("a"));
    await field(wrapper, "Redirect URIs").trigger("blur");
  });

  it("shows a taken id under the field, and another refusal above the keys", async () => {
    const wrapper = mount(AdminOauthClientForm, { attachTo: document.body });
    await field(wrapper, "Client id").setValue("app");
    await field(wrapper, "Name").setValue("App");
    fetchMock.mockResolvedValueOnce(jsonResponse(409, { error: "That id is taken." }));
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.find("[aria-invalid='true']").element).toBe(field(wrapper, "Client id").element);
    expect(wrapper.text()).toContain("That id is taken.");
    expect(document.activeElement).toBe(field(wrapper, "Client id").element);
    expect(console.error).not.toHaveBeenCalled();

    await field(wrapper, "Client id").setValue("app-2");
    fetchMock.mockResolvedValueOnce(jsonResponse(400, { error: "Refused." }));
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(wrapper.find("[role='alert']").text()).toBe("Refused.");
    expect(document.activeElement).toBe(wrapper.find("[type='submit']").element);
  });

  it("edits a client without its id, warning about the scopes it removes", async () => {
    const wrapper = mount(AdminOauthClientForm, {
      props: { client: client() },
      attachTo: document.body
    });
    expect(wrapper.text()).not.toContain("Client id");
    expect((field(wrapper, "Name").element as HTMLInputElement).value).toBe("App");
    expect(document.activeElement).toBe(field(wrapper, "Name").element);
    expect(wrapper.find("[role='status']").exists()).toBe(false);

    await field(wrapper, "Scopes").setValue("write");
    const warning = wrapper.find("[role='status']");
    expect(warning.text()).toBe(Messages.Admin.oauthScopesRemoved(["app:read"]));
    expect(wrapper.find("[type='submit']").attributes("aria-describedby")).toBe(
      warning.attributes("id")
    );

    const saved = client({ scopes: ["write"] });
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { client: saved }));
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(sent(fetchMock)).toEqual({
      url: "https://api.test/admin/oauth-clients/app",
      method: "PATCH",
      body: {
        name: "App",
        redirectUris: ["https://app.example/cb"],
        scopes: ["write"],
        accountStatus: false
      }
    });
    expect(wrapper.emitted("saved")).toEqual([[saved]]);
  });

  it.each([404, 409])("hands an edit's %i on as a change made elsewhere", async (status) => {
    const wrapper = mount(AdminOauthClientForm, { props: { client: client() } });
    fetchMock.mockResolvedValueOnce(jsonResponse(status, { error: "Gone." }));
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(wrapper.emitted("changed")).toEqual([["Gone."]]);
  });

  it("shows an edit's other failure, and cancels unless it's saving", async () => {
    const wrapper = mount(AdminOauthClientForm, { props: { client: client() } });
    fetchMock.mockResolvedValueOnce(jsonResponse(500, {}));
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(wrapper.find("[role='alert']").text()).toBe(
      `${Messages.Admin.updateOauthClientFailed}: 500`
    );

    const { respond } = deferResponse(fetchMock);
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(wrapper.find("[type='submit']").text()).toBe("Saving");
    await wrapper.find("form").trigger("submit");
    await wrapper.find("form").trigger("keydown", { key: "Escape" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(wrapper.emitted("cancel")).toBeUndefined();

    respond(jsonResponse(500, {}));
    await flushPromises();
    await wrapper.findAll("button").at(-1)!.trigger("click");
    expect(wrapper.emitted("cancel")).toHaveLength(1);
  });
});
