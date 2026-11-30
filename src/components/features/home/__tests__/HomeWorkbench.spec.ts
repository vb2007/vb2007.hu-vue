import { afterEach, describe, expect, it } from "vitest";
import { enableAutoUnmount, flushPromises } from "@vue/test-utils";
import HomeWorkbench from "@/components/features/home/HomeWorkbench.vue";
import PasteComposer from "@/components/features/pastebin/PasteComposer.vue";
import ShortenPanel from "@/components/features/shorten/ShortenPanel.vue";
import UploadComposer from "@/components/features/uploads/UploadComposer.vue";
import { isLoggedIn, isSessionChecked } from "@/scripts/authentication/authState";
import { jsonResponse, mockFetch } from "@/__tests__/helpers/fetch";
import { mountWithRouter } from "@/__tests__/helpers/mount";
import { someUsage } from "@/__tests__/helpers/uploads";

enableAutoUnmount(afterEach);

const mountBench = (path = "/") => mountWithRouter(HomeWorkbench, {}, path);
type Bench = Awaited<ReturnType<typeof mountBench>>["wrapper"];

/** Picks a tool with the card's switch, like a click on its key. */
const pick = async (wrapper: Bench, tool: string) => {
  await wrapper.find(`input[type="radio"][value="${tool}"]`).setValue(true);
  await flushPromises();
};

/** Files dragged over the window, or something else (text, a link). */
const drag = (types: string[]) => {
  const event = new Event("dragenter");
  Object.defineProperty(event, "dataTransfer", { value: { types } });
  window.dispatchEvent(event);
};

describe("HomeWorkbench", () => {
  it("opens on the shortener, the switch above the card standing in for its head", async () => {
    isLoggedIn.value = true;
    const { wrapper } = await mountBench();

    expect(wrapper.find(".bench").classes()).toContain("bench--shorten");
    expect(wrapper.findComponent(ShortenPanel).exists()).toBe(true);
    expect(wrapper.find("h1").text()).toBe("Shorten");
    expect(wrapper.find(".board__head").classes()).toContain("visually-hidden");
    expect(wrapper.findAll(".home__switch label").map((key) => key.text())).toEqual([
      "Shorten",
      "Paste",
      "Upload"
    ]);
    expect(wrapper.find(".bench__foot a").attributes("href")).toBe("/shorten");
    expect(wrapper.find(".bench__foot a").text()).toBe("Your links");
  });

  it("becomes the picked tool and keeps it in the address", async () => {
    isLoggedIn.value = true;
    const { wrapper, router } = await mountBench();

    await pick(wrapper, "paste");

    expect(router.currentRoute.value.query).toEqual({ tool: "paste" });
    expect(wrapper.find(".bench").classes()).toContain("bench--paste");
    expect(wrapper.findComponent(PasteComposer).exists()).toBe(true);
    expect(wrapper.find(".bench__foot a").attributes("href")).toBe("/pastebin");

    // The switch is the same element throughout, so a key pressed with the keyboard keeps the focus.
    const switchBefore = wrapper.find(".home__switch").element;
    await pick(wrapper, "shorten");
    expect(router.currentRoute.value.query).toEqual({});
    expect(wrapper.findComponent(ShortenPanel).exists()).toBe(true);
    expect(wrapper.find(".home__switch").element).toBe(switchBefore);
  });

  it("keeps what was typed in one tool while another is on show", async () => {
    isLoggedIn.value = true;
    const { wrapper } = await mountBench("/?tool=paste");
    await wrapper.find("textarea").setValue("const answer = 42;");

    await pick(wrapper, "shorten");
    await pick(wrapper, "paste");

    expect(wrapper.find("textarea").element.value).toBe("const answer = 42;");
  });

  it("opens the tool the address names, and the shortener for one it doesn't know", async () => {
    isLoggedIn.value = true;
    mockFetch().mockResolvedValueOnce(jsonResponse(200, someUsage()));
    const { wrapper, router } = await mountBench("/?tool=upload");
    await flushPromises();

    expect(wrapper.findComponent(UploadComposer).props("usage")).toEqual(someUsage());
    expect(wrapper.find(".bench__foot a").attributes("href")).toBe("/upload");

    await router.push("/?tool=fax");
    await flushPromises();
    expect(wrapper.findComponent(ShortenPanel).exists()).toBe(true);
  });

  it("asks for the upload rules again after an upload, or one the API refused", async () => {
    isLoggedIn.value = true;
    const fetchMock = mockFetch();
    fetchMock.mockResolvedValue(jsonResponse(200, someUsage()));
    const { wrapper } = await mountBench("/?tool=upload");
    await flushPromises();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    wrapper.findComponent(UploadComposer).vm.$emit("uploaded");
    wrapper.findComponent(UploadComposer).vm.$emit("refused");
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("turns to the upload card when files are dragged over the page", async () => {
    isLoggedIn.value = true;
    mockFetch().mockResolvedValueOnce(jsonResponse(200, someUsage()));
    const { wrapper } = await mountBench();

    drag(["text/plain"]);
    await flushPromises();
    expect(wrapper.findComponent(ShortenPanel).exists()).toBe(true);

    drag(["Files"]);
    await flushPromises();
    expect(wrapper.findComponent(UploadComposer).exists()).toBe(true);
  });

  it("shows a visitor each tool's gate, asks the API nothing and ignores dragged files", async () => {
    isSessionChecked.value = true;
    const fetchMock = mockFetch();
    const { wrapper } = await mountBench("/?tool=upload");

    expect(wrapper.find(".bench__foot").text()).toBe(
      "Opening a shared link, paste or file needs no account; making one does."
    );
    expect(wrapper.find('a[href="/login"]').exists()).toBe(true);

    await pick(wrapper, "shorten");
    drag(["Files"]);
    await flushPromises();

    expect(wrapper.findComponent(ShortenPanel).exists()).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("stops listening for drags once it's gone", async () => {
    isLoggedIn.value = true;
    const { wrapper, router } = await mountBench();

    wrapper.unmount();
    drag(["Files"]);
    await flushPromises();

    expect(router.currentRoute.value.query).toEqual({});
  });
});
