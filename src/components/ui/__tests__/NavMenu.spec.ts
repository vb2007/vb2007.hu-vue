import { describe, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import NavMenu from "@/components/ui/NavMenu.vue";
import { mountWithRouter } from "@/__tests__/helpers/mount";

const mountMenu = (props: { current?: boolean; align?: "start" | "end" } = {}) =>
  mountWithRouter(NavMenu, {
    attachTo: document.body,
    props: { label: "Account", ...props },
    slots: { default: '<a href="/account">Settings</a>' }
  });
type Menu = Awaited<ReturnType<typeof mountMenu>>["wrapper"];

const key = (wrapper: Menu) => wrapper.find(".menu__key");
const isOpen = (wrapper: Menu) => key(wrapper).attributes("aria-expanded") === "true";

describe("NavMenu", () => {
  it("keeps its links folded away under a key that names the group", async () => {
    const { wrapper } = await mountMenu();

    expect(key(wrapper).text()).toBe("Account");
    expect(isOpen(wrapper)).toBe(false);
    expect(wrapper.find(".menu__list").isVisible()).toBe(false);
    expect(key(wrapper).attributes("aria-controls")).toBe(wrapper.find(".menu__list").element.id);
    expect(wrapper.classes()).toContain("menu--start");
    wrapper.unmount();
  });

  it("opens and closes with its key", async () => {
    const { wrapper } = await mountMenu();

    await key(wrapper).trigger("click");
    expect(isOpen(wrapper)).toBe(true);
    expect(wrapper.find(".menu__list").isVisible()).toBe(true);
    expect(wrapper.find(".menu__list a").text()).toBe("Settings");

    await key(wrapper).trigger("click");
    expect(isOpen(wrapper)).toBe(false);
    wrapper.unmount();
  });

  it("carries where the user is, and lines up with either edge", async () => {
    const { wrapper } = await mountMenu({ current: true, align: "end" });

    expect(key(wrapper).classes()).toContain("menu__key--current");
    expect(wrapper.classes()).toContain("menu--end");
    wrapper.unmount();
  });

  it("closes on Escape and hands the focus back to its key", async () => {
    const { wrapper } = await mountMenu();

    // Closed, Escape is none of its business.
    await wrapper.trigger("keydown", { key: "Escape" });
    expect(document.activeElement).not.toBe(key(wrapper).element);

    // Open, the Escape is spent on it and goes no further, e.g. to the bar's own menu.
    const heard = vi.fn();
    window.addEventListener("keydown", heard);
    await key(wrapper).trigger("click");
    await wrapper.find(".menu__list a").trigger("keydown", { key: "Escape" });
    window.removeEventListener("keydown", heard);

    expect(isOpen(wrapper)).toBe(false);
    expect(document.activeElement).toBe(key(wrapper).element);
    expect(heard).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it("closes on a press anywhere else, but not on one inside it", async () => {
    const { wrapper } = await mountMenu();
    await key(wrapper).trigger("click");

    wrapper.find(".menu__list").element.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    await flushPromises();
    expect(isOpen(wrapper)).toBe(true);

    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    await flushPromises();
    expect(isOpen(wrapper)).toBe(false);
    wrapper.unmount();
  });

  it("closes when the focus moves on, but not when it just goes or stays inside", async () => {
    const { wrapper } = await mountMenu();
    const outside = document.createElement("button");
    document.body.append(outside);
    await key(wrapper).trigger("click");

    await wrapper.trigger("focusout", { relatedTarget: null });
    await wrapper.trigger("focusout", { relatedTarget: wrapper.find(".menu__list a").element });
    expect(isOpen(wrapper)).toBe(true);

    await wrapper.trigger("focusout", { relatedTarget: outside });
    expect(isOpen(wrapper)).toBe(false);
    outside.remove();
    wrapper.unmount();
  });

  it("closes when the page changes, and stops listening once it's gone", async () => {
    const { wrapper, router } = await mountMenu();
    await key(wrapper).trigger("click");

    await router.push("/login");
    await flushPromises();
    expect(isOpen(wrapper)).toBe(false);

    wrapper.unmount();
    // A press after it's gone finds nothing to close, and nothing to trip over.
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
  });
});
