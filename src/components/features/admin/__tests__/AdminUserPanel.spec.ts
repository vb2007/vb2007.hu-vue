import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { RouterLink } from "vue-router";
import AdminUserPanel from "@/components/features/admin/AdminUserPanel.vue";
import AdminUserAction from "@/components/features/admin/AdminUserAction.vue";
import AdminQuotaEditor from "@/components/features/admin/AdminQuotaEditor.vue";
import AdminResetMfa from "@/components/features/admin/AdminResetMfa.vue";
import AdminSizeEditor from "@/components/features/admin/AdminSizeEditor.vue";
import AdminRevokeApiKeys from "@/components/features/admin/AdminRevokeApiKeys.vue";
import AdminUserSuspension from "@/components/features/admin/AdminUserSuspension.vue";
import { Messages } from "@/constants/messages";
import { SIZE_UNITS } from "@/scripts/utility/sizeUtil";
import type { AdminUserDetails } from "@/types/api/admin";
import { anAdminUser, anAdminUserDetails, anApiKey } from "@/__tests__/helpers/admin";
import { jsonResponse, mockFetch } from "@/__tests__/helpers/fetch";
import { createTestRouter } from "@/__tests__/helpers/mount";

const { MB, GB } = SIZE_UNITS;

const buttonNamed = (wrapper: Pick<VueWrapper, "findAll">, name: string) =>
  wrapper.findAll("button").find((button) => button.text().includes(name))!;

enableAutoUnmount(afterEach);

const facts = (wrapper: VueWrapper) =>
  Object.fromEntries(
    wrapper
      .findAll(".fact")
      .map((fact) => [fact.find("dt").text(), fact.find("dd").text().replace(/\s+/g, " ")])
  );

describe("AdminUserPanel", () => {
  let fetchMock: ReturnType<typeof mockFetch>;

  beforeEach(() => {
    fetchMock = mockFetch();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  const mountPanel = async (user: AdminUserDetails | Response, id = "a") => {
    fetchMock.mockResolvedValueOnce(
      "status" in user && typeof user.status === "number"
        ? (user as Response)
        : jsonResponse(200, { user })
    );
    const wrapper = mount(AdminUserPanel, {
      props: { id },
      global: { plugins: [createTestRouter()] }
    });
    return wrapper;
  };

  it("says it's loading, then titles the board with the username", async () => {
    const wrapper = await mountPanel(anAdminUserDetails("a"));

    expect(wrapper.find("h1").text()).toBe("Account");
    expect(wrapper.find(".note").text()).toBe("Loading the account…");

    await flushPromises();
    expect(wrapper.find("h1").text()).toBe("user-a");
    expect(String(fetchMock.mock.calls[0][0])).toBe("https://api.test/admin/users/a");
  });

  it("lists who the account is, how it logs in and what it owns", async () => {
    const wrapper = await mountPanel(anAdminUserDetails("a"));
    await flushPromises();

    expect(wrapper.find(".summary time").attributes("datetime")).toBe("2026-01-10T12:00:00.000Z");
    expect(wrapper.find(".summary").text()).toMatch(/^Joined /);
    expect(wrapper.find(".tag").exists()).toBe(false);
    expect(facts(wrapper)).toEqual({
      Username: "user-a",
      "E-mail": "a@example.com Confirmed",
      Password: "Set",
      GitHub: "Not linked",
      MFA: "Off",
      Owns: "3 pastes · 1 short link · 12 uploads",
      ID: "a"
    });
  });

  it.each([
    [{ email: true, recoveryCodesLeft: 10 }, "E-mail · 10 recovery codes left"],
    [{ totp: true, passkeys: 1 }, "Authenticator app · 0 recovery codes left · 1 passkey"],
    [
      { email: true, totp: true, passkeys: 2, recoveryCodesLeft: 1 },
      "E-mail and authenticator app · 1 recovery code left · 2 passkeys"
    ],
    // Passkeys alone ask for no second step, but they're still the account's.
    [{ passkeys: 3 }, "Off · 3 passkeys"]
  ])("names the MFA that's on: %o", async (mfa, shown) => {
    const wrapper = await mountPanel(
      anAdminUserDetails("a", {
        mfa: { email: false, totp: false, passkeys: 0, recoveryCodesLeft: 0, ...mfa }
      })
    );
    await flushPromises();

    expect(facts(wrapper).MFA).toBe(shown);
  });

  it("shows the MFA as the reset left it, keeping the passkeys", async () => {
    const wrapper = await mountPanel(
      anAdminUserDetails("a", {
        mfa: { email: true, totp: true, passkeys: 2, recoveryCodesLeft: 9 }
      })
    );
    await flushPromises();

    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, {
        message: "User's MFA reset successfully: every method is off and their session was ended."
      })
    );
    const reset = wrapper.findComponent(AdminResetMfa);
    await reset.find(".action__keys button").trigger("click");
    await reset.find("form").trigger("submit");
    await flushPromises();

    expect(String(fetchMock.mock.calls[1][0])).toBe("https://api.test/admin/users/a/mfa");
    expect(facts(wrapper).MFA).toBe("Off · 2 passkeys");
    expect(reset.find(".status--success").text()).toBe(Messages.Admin.mfaReset("user-a"));
  });

  it("has no Reset MFA key on the admin's own account", async () => {
    const wrapper = await mountPanel(
      anAdminUserDetails("a", {
        isSuperuser: true,
        mfa: { email: true, totp: false, passkeys: 0, recoveryCodesLeft: 10 }
      })
    );
    await flushPromises();

    const reset = wrapper.findComponent(AdminResetMfa);
    expect(reset.find(".action__note").text()).toBe(Messages.Admin.superuserMfaNotResettable);
    expect(reset.find("button").exists()).toBe(false);
  });

  it("names a pending address, GitHub and a GitHub-only account", async () => {
    const wrapper = await mountPanel(
      anAdminUserDetails("a", {
        hasPassword: false,
        githubLogin: "octo-cat",
        pendingEmail: "new@example.com",
        counts: { pastes: 1, shortUrls: 2, uploads: 1 }
      })
    );
    await flushPromises();

    expect(facts(wrapper)).toMatchObject({
      // The current address keeps its badge: the new one has a row of its own.
      "E-mail": "a@example.com Confirmed",
      "Changing to": "new@example.com (waiting for its code)",
      Password: "None: logs in with GitHub only",
      GitHub: "@octo-cat",
      Owns: "1 paste · 2 short links · 1 upload"
    });
  });

  it("marks an unconfirmed address and an account with no way to log in", async () => {
    const wrapper = await mountPanel(
      anAdminUserDetails("a", { emailVerified: false, hasPassword: false })
    );
    await flushPromises();

    expect(facts(wrapper)).toMatchObject({
      "E-mail": "a@example.com (not confirmed)",
      Password: "None"
    });
  });

  it("tags and dates a suspension, and tags the admin and a custom quota", async () => {
    const wrapper = await mountPanel(
      anAdminUserDetails("a", {
        isSuperuser: true,
        suspendedAt: "2026-11-05T09:00:00.000Z",
        uploads: { hasCustomQuota: true }
      })
    );
    await flushPromises();

    expect(wrapper.findAll(".tag").map((tag) => tag.text())).toEqual([
      "Admin",
      "Suspended",
      "Custom quota"
    ]);
    expect(facts(wrapper).Suspended).toMatch(/^Since .+: they can't log in\.$/);
    expect(wrapper.find(".fact--suspended time").attributes("datetime")).toBe(
      "2026-11-05T09:00:00.000Z"
    );
    expect(wrapper.find(".storage__usage").text()).toContain("on a custom quota.");
  });

  it("measures the storage and edits the quota in place", async () => {
    const wrapper = await mountPanel(anAdminUserDetails("a"));
    await flushPromises();

    expect(wrapper.find(".measure__figure").text()).toBe("2 GB of 10 GB");
    expect(wrapper.find(".storage__usage .note").text()).toBe(
      `${(2 * GB).toLocaleString()} bytes used, on the default quota.`
    );
    expect(wrapper.find(".over").exists()).toBe(false);

    const updated = anAdminUser("a", { uploads: { quotaBytes: 20 * GB, hasCustomQuota: true } });
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { user: updated }));
    await wrapper.find("input").setValue("20");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.find(".measure__figure").text()).toBe("2 GB of 20 GB");
    expect(wrapper.find(".status").text()).toBe("Quota set to 20 GB.");
    // The details stay: the quota's answer doesn't carry them.
    expect(facts(wrapper).Owns).toBe("3 pastes · 1 short link · 12 uploads");
  });

  it("shows how far over the quota it is, and a failed save", async () => {
    const wrapper = await mountPanel(
      anAdminUserDetails("a", { uploads: { usedBytes: 12 * GB, quotaBytes: 10 * GB } })
    );
    await flushPromises();

    expect(wrapper.find(".over").text()).toBe("Over by 2 GB.");

    fetchMock.mockResolvedValueOnce(jsonResponse(500, { error: "Database down." }));
    await wrapper.find("input").setValue("11");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.find(".storage__editor .status").text()).toBe("Database down.");
    expect(wrapper.findComponent(AdminQuotaEditor).props("saving")).toBe(false);
  });

  it("states the file size limit exactly and sets it, resets it or shows why it failed", async () => {
    const wrapper = await mountPanel(
      anAdminUserDetails("a", {
        uploads: { maxFileSizeBytes: 1500000, hasCustomMaxFileSize: true }
      })
    );
    await flushPromises();
    const [, limit] = wrapper.findAll(".storage");
    const editor = limit.findComponent(AdminSizeEditor);

    expect(limit.find(".limit").text()).toBe("1,500,000 bytes per file");
    expect(limit.find(".note").text()).toBe(
      "The largest file user-a can upload, on a custom limit."
    );
    // It opens on the exact size, so there's nothing to save until it changes.
    expect(limit.find("input").element.value).toBe("1500000");
    expect(limit.find("select").element.value).toBe("B");
    expect(buttonNamed(limit, "Save file size limit").attributes("disabled")).toBeDefined();
    // Named apart from the quota's editor above it.
    expect(wrapper.findAll("form").map((form) => form.attributes("aria-label"))).toEqual([
      "Set user-a's quota",
      "Set user-a's file size limit"
    ]);
    expect(limit.find("select").attributes("aria-label")).toBe("File size limit unit");

    const set = anAdminUser("a", {
      uploads: { maxFileSizeBytes: 2 * MB, hasCustomMaxFileSize: true }
    });
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { user: set }));
    await limit.find("input").setValue("2");
    await limit.find("select").setValue("MB");
    await limit.find("form").trigger("submit");
    await flushPromises();

    expect(JSON.parse(fetchMock.mock.lastCall![1]!.body as string)).toEqual({
      maxFileSizeBytes: 2 * MB
    });
    expect(limit.find(".limit").text()).toBe("2 MB per file");
    expect(limit.find(".status").text()).toBe("File size limit set to 2 MB.");

    const reset = anAdminUser("a", { uploads: { maxFileSizeBytes: 100 * MB } });
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { user: reset }));
    await buttonNamed(limit, "Use default").trigger("click");
    await flushPromises();

    expect(JSON.parse(fetchMock.mock.lastCall![1]!.body as string)).toEqual({
      maxFileSizeBytes: null
    });
    expect(limit.find(".note").text()).toBe(
      "The largest file user-a can upload, on the default limit."
    );
    expect(limit.find(".status").text()).toBe("Back on the default file size limit, 100 MB.");
    expect(buttonNamed(limit, "Use default").attributes("disabled")).toBeDefined();

    // Below 1 byte isn't a limit.
    await limit.find("input").setValue("0");
    await limit.find("form").trigger("submit");
    await flushPromises();
    expect(limit.text()).toContain("Enter a size of 1 byte or more.");

    fetchMock.mockResolvedValueOnce(jsonResponse(500, { error: "Database down." }));
    await limit.find("input").setValue("50");
    await limit.find("form").trigger("submit");
    await flushPromises();

    expect(limit.find(".storage__editor .status").text()).toBe("Database down.");
    expect(editor.props("saving")).toBe(false);
  });

  it("leads to the account's uploads from its Actions", async () => {
    const wrapper = await mountPanel(anAdminUserDetails("a"));
    await flushPromises();

    const actions = wrapper.findAllComponents(AdminUserAction);
    expect(actions.map((action) => action.props("title"))).toEqual([
      "Uploads",
      "Rename",
      "Log out everywhere",
      "Revoke API keys",
      "Reset MFA",
      "Suspend account",
      "Delete account"
    ]);
    expect(actions[0].find(".action__note").text()).toBe(
      "Open, rename, make private or delete user-a's 12 uploads."
    );
    expect(actions[0].find('a[href="/admin/users/a/uploads"]').text()).toBe("Browse uploads");
    // The name goes along, so the uploads page can say whose they are before they load.
    expect(actions[0].findComponent(RouterLink).props("to")).toEqual({
      name: "admin-user-uploads",
      params: { id: "a" },
      state: { uploadsOwner: "user-a" }
    });
  });

  it("tags and dates the account once it's suspended, keeping the details but not the API keys", async () => {
    const wrapper = await mountPanel(
      anAdminUserDetails("a", { githubLogin: "octo", apiKeys: [anApiKey("k1")] })
    );
    await flushPromises();
    expect(wrapper.find(".tag").exists()).toBe(false);
    expect(wrapper.findAll(".key")).toHaveLength(1);

    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, {
        message: "User suspended successfully: their session was ended.",
        user: anAdminUser("a", { suspendedAt: "2026-11-06T10:00:00.000Z" })
      })
    );
    await wrapper.findComponent(AdminUserSuspension).find("button").trigger("click");
    await wrapper.find(".confirm").trigger("submit");
    await flushPromises();

    expect(wrapper.findAll(".tag").map((tag) => tag.text())).toEqual(["Suspended"]);
    expect(facts(wrapper).Suspended).toMatch(/^Since .+: they can't log in\.$/);
    expect(facts(wrapper).GitHub).toBe("@octo");
    expect(wrapper.find(".actions .status--success").text()).toBe(
      Messages.Admin.suspended("user-a")
    );
    // The suspension deleted them.
    expect(wrapper.findAll(".key")).toHaveLength(0);
    expect(wrapper.find(".none").text()).toBe("user-a has no API keys.");
  });

  it("empties the API keys when a suspension is lifted too, which deletes them again", async () => {
    const wrapper = await mountPanel(
      anAdminUserDetails("a", {
        suspendedAt: "2026-11-06T10:00:00.000Z",
        apiKeys: [anApiKey("k1")]
      })
    );
    await flushPromises();

    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, { message: "User unsuspended successfully.", user: anAdminUser("a") })
    );
    await wrapper.findComponent(AdminUserSuspension).find("button").trigger("click");
    await flushPromises();

    expect(wrapper.find(".tag").exists()).toBe(false);
    expect(wrapper.findAll(".key")).toHaveLength(0);
  });

  it("lists the account's API keys, and empties the list once they're revoked", async () => {
    const wrapper = await mountPanel(
      anAdminUserDetails("a", { apiKeys: [anApiKey("k1"), anApiKey("k2")] })
    );
    await flushPromises();
    expect(wrapper.find('ul[aria-label="user-a\'s API keys"]').findAll("li")).toHaveLength(2);

    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, {
        message: "User's API keys revoked successfully.",
        user: { id: "a", username: "user-a" },
        revoked: 2
      })
    );
    const revoke = wrapper.findComponent(AdminRevokeApiKeys).find("button");
    await revoke.trigger("click");
    await revoke.trigger("click");
    await flushPromises();

    expect(wrapper.findAll(".key")).toHaveLength(0);
    expect(wrapper.find(".none").text()).toBe("user-a has no API keys.");
    expect(wrapper.findComponent(AdminRevokeApiKeys).find(".status--success").text()).toBe(
      Messages.Admin.apiKeysRevoked(2, "user-a")
    );
  });

  it("titles the board with the new name once it's renamed, keeping the details", async () => {
    const wrapper = await mountPanel(anAdminUserDetails("a"));
    await flushPromises();

    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, { user: anAdminUser("a", { username: "milo" }) })
    );
    const rename = wrapper.findAllComponents(AdminUserAction)[1];
    await rename.find(".action__keys button").trigger("click");
    await rename.find("input").setValue("milo");
    await rename.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.find("h1").text()).toBe("milo");
    expect(facts(wrapper)).toMatchObject({
      Username: "milo",
      Owns: "3 pastes · 1 short link · 12 uploads"
    });
  });

  it("says when the account has no uploads", async () => {
    const wrapper = await mountPanel(
      anAdminUserDetails("a", { uploads: { count: 0, usedBytes: 0 } })
    );
    await flushPromises();

    expect(wrapper.find(".action__note").text()).toBe("user-a has no uploads.");
  });

  it.each([
    [400, "Invalid ID format: must be a 24 character HEX string.", Messages.Admin.userInvalidId],
    [404, "There is no such user with that ID.", Messages.Admin.userNotFound]
  ])("shows a %i as a link that leads to no account", async (status, error, message) => {
    const wrapper = await mountPanel(jsonResponse(status, { error }), "nope");
    await flushPromises();

    expect(wrapper.find("h1").text()).toBe("Account");
    expect(wrapper.find(".status").text()).toBe(message);
    expect(wrapper.find(".facts").exists()).toBe(false);
    // Trying again leads to the same nowhere.
    expect(wrapper.find("button").exists()).toBe(false);
  });

  it("offers another try after a failure that isn't about the link", async () => {
    const wrapper = await mountPanel(jsonResponse(500, undefined, "Server Error"));
    await flushPromises();

    expect(wrapper.find(".status").text()).toBe(`${Messages.Admin.userFailed}: Server Error`);
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { user: anAdminUserDetails("a") }));
    const retry = wrapper.findAll("button").find((button) => button.text() === "Try again")!;
    await retry.trigger("click");
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[1][0])).toBe("https://api.test/admin/users/a");
    expect(wrapper.find("h1").text()).toBe("user-a");
  });

  it("loads the next account when the ID changes", async () => {
    const wrapper = await mountPanel(anAdminUserDetails("a"));
    await flushPromises();

    fetchMock.mockResolvedValueOnce(jsonResponse(200, { user: anAdminUserDetails("b") }));
    await wrapper.setProps({ id: "b" });
    await flushPromises();

    expect(wrapper.find("h1").text()).toBe("user-b");
  });
});

describe("AdminUserAction", () => {
  it("leaves out the key line when there's no key", () => {
    const wrapper = mount(AdminUserAction, {
      props: { title: "Log out", icon: "lock" },
      slots: { default: "Ends every session." }
    });

    expect(wrapper.find("h3").text()).toBe("Log out");
    expect(wrapper.find(".action__note").text()).toBe("Ends every session.");
    expect(wrapper.find(".action__keys").exists()).toBe(false);
  });

  it("puts its key under the note, and a panel under the key", () => {
    const wrapper = mount(AdminUserAction, {
      props: { title: "Rename", icon: "pencil" },
      slots: { default: "Note", key: "<button>Rename</button>", panel: "<form>Form</form>" }
    });

    expect(wrapper.find(".action__keys button").text()).toBe("Rename");
    expect(wrapper.find(".action__keys + form").text()).toBe("Form");
  });
});
