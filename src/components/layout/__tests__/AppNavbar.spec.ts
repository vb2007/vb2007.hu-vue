import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import AppNavbar from "@/components/layout/AppNavbar.vue";
import NavMenu from "@/components/ui/NavMenu.vue";
import {
  isLoggedIn,
  isSessionChecked,
  isSuperuser,
  userEmail,
  username
} from "@/scripts/authentication/authState";
import { logout, restoreSession } from "@/scripts/authentication/user";
import { mountWithRouter } from "@/__tests__/helpers/mount";

vi.mock("@/scripts/authentication/user", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/scripts/authentication/user")>()),
  logout: vi.fn(),
  restoreSession: vi.fn()
}));

const mountNavbar = () => mountWithRouter(AppNavbar, { attachTo: document.body });
type Navbar = Awaited<ReturnType<typeof mountNavbar>>["wrapper"];

const toggle = (wrapper: Navbar) => wrapper.find(".bar__toggle");

const isOpen = (wrapper: Navbar) =>
  wrapper.find("#site-menu").classes().includes("bar__menu--open");

/** A group's key in the bar, by the name it's read out with. */
const menuOf = (wrapper: Navbar, label: string) =>
  wrapper.findAllComponents(NavMenu).find((menu) => menu.props("label") === label)!;

describe("AppNavbar", () => {
  beforeEach(() => {
    vi.mocked(logout).mockReset();
    vi.mocked(restoreSession).mockReset();
  });

  it("checks the session on mount and shows no account actions until it is known", async () => {
    const { wrapper } = await mountNavbar();

    expect(restoreSession).toHaveBeenCalledOnce();
    expect(wrapper.find(".bar__account").text()).toBe("");
    wrapper.unmount();
  });

  it("keeps every tool one click away, the name leading home", async () => {
    const { wrapper } = await mountNavbar();

    expect(wrapper.find(".bar__brand").attributes("href")).toBe("/");
    expect(
      wrapper.findAll(".bar__tools > a").map((link) => [link.attributes("href"), link.text()])
    ).toEqual([
      ["/shorten", "Shorten"],
      ["/pastebin", "Paste"],
      ["/upload", "Upload"]
    ]);
    wrapper.unmount();
  });

  it("lights the tool whose page is open", async () => {
    const { wrapper, router } = await mountNavbar();
    await router.push("/pastebin");
    await flushPromises();

    const current = wrapper.findAll('.bar__tools > a[aria-current="page"]');
    expect(current.map((link) => link.text())).toEqual(["Paste"]);
    wrapper.unmount();
  });

  it("groups the integrations under their own key, lit on their pages", async () => {
    const { wrapper, router } = await mountNavbar();
    const integrations = menuOf(wrapper, "Integrations");

    expect(integrations.props("current")).toBe(false);
    const sharex = integrations.find('a[href="/account/sharex"]');
    expect(sharex.text()).toContain("ShareX");
    expect(sharex.find("small").text()).not.toBe("");

    await router.push("/account/sharex");
    await flushPromises();
    expect(integrations.props("current")).toBe(true);
    wrapper.unmount();
  });

  it("offers log in and register once the visitor is known to be logged out", async () => {
    isSessionChecked.value = true;
    const { wrapper } = await mountNavbar();

    const links = wrapper.findAll(".bar__account a").map((link) => link.attributes("href"));
    expect(links).toEqual(["/login", "/register"]);
    wrapper.unmount();
  });

  it("puts the account's pages and Log out under the user's name", async () => {
    isLoggedIn.value = true;
    username.value = "me";
    userEmail.value = "me@example.com";
    const { wrapper, router } = await mountNavbar();
    const account = menuOf(wrapper, "Account");

    expect(account.find("button").text()).toBe("Account: me");
    expect(wrapper.find(".bar__user").attributes("title")).toBe("me@example.com");
    expect(account.findAll("a").map((link) => link.attributes("href"))).toEqual([
      "/account",
      "/account/api-keys"
    ]);
    expect(account.props("current")).toBe(false);

    await router.push("/account/api-keys");
    await flushPromises();
    expect(account.props("current")).toBe(true);
    wrapper.unmount();
  });

  it("names the account by its address while it has no username", async () => {
    isLoggedIn.value = true;
    userEmail.value = "me@example.com";
    const { wrapper } = await mountNavbar();

    expect(wrapper.find(".bar__user").text()).toBe("me@example.com");
    wrapper.unmount();
  });

  it("logs out from the account's group, and closes the menu", async () => {
    isLoggedIn.value = true;
    const { wrapper } = await mountNavbar();

    await toggle(wrapper).trigger("click");
    await menuOf(wrapper, "Account").find(".menu__list button").trigger("click");
    await flushPromises();

    expect(logout).toHaveBeenCalledOnce();
    expect(isOpen(wrapper)).toBe(false);
    wrapper.unmount();
  });

  it("links the admin page for the superuser only", async () => {
    isLoggedIn.value = true;
    const { wrapper } = await mountNavbar();
    expect(wrapper.find('.bar__account a[href="/admin"]').exists()).toBe(false);

    isSuperuser.value = true;
    await flushPromises();
    expect(wrapper.find('.bar__account a[href="/admin"]').text()).toBe("Admin");
    expect(wrapper.find(".bar__admin").exists()).toBe(true);
    wrapper.unmount();
  });

  it.each([
    ["/admin", "page"],
    ["/admin/", "page"],
    ["/admin/users", "true"],
    ["/admin/users/u9/uploads", "true"],
    ["/admin/no-such-section", undefined],
    ["/upload", undefined]
  ])("marks the Admin key as where the superuser is on %s", async (path, current) => {
    isLoggedIn.value = true;
    isSuperuser.value = true;
    const { wrapper, router } = await mountNavbar();
    await router.push(path);
    await flushPromises();

    expect(wrapper.find(".bar__admin").attributes("aria-current")).toBe(current);
    wrapper.unmount();
  });

  it("opens and closes the mobile menu with the toggle", async () => {
    const { wrapper } = await mountNavbar();
    expect(toggle(wrapper).attributes("aria-expanded")).toBe("false");
    expect(toggle(wrapper).text()).toBe("Open menu");

    await toggle(wrapper).trigger("click");
    expect(isOpen(wrapper)).toBe(true);
    expect(toggle(wrapper).attributes("aria-expanded")).toBe("true");
    expect(toggle(wrapper).text()).toBe("Close menu");

    await toggle(wrapper).trigger("click");
    expect(isOpen(wrapper)).toBe(false);
    wrapper.unmount();
  });

  it("closes the menu on Escape and ignores other keys", async () => {
    const { wrapper } = await mountNavbar();

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await toggle(wrapper).trigger("click");
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    await flushPromises();
    expect(isOpen(wrapper)).toBe(true);

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await flushPromises();
    expect(isOpen(wrapper)).toBe(false);
    wrapper.unmount();
  });

  it("closes the menu after navigating", async () => {
    const { wrapper, router } = await mountNavbar();
    await toggle(wrapper).trigger("click");

    await router.push("/login");
    await flushPromises();

    expect(isOpen(wrapper)).toBe(false);
    wrapper.unmount();
  });

  it("stops listening for Escape once unmounted", async () => {
    const removeListener = vi.spyOn(window, "removeEventListener");
    const { wrapper } = await mountNavbar();

    wrapper.unmount();

    expect(removeListener).toHaveBeenCalledWith("keydown", expect.any(Function));
  });
});
