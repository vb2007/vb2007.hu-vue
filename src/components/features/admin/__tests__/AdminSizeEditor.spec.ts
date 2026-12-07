import { describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import AdminSizeEditor from "@/components/features/admin/AdminSizeEditor.vue";
import { SIZE_UNITS } from "@/scripts/utility/sizeUtil";
import type { SizeEditorTexts } from "@/types/admin";

const { GB } = SIZE_UNITS;

const texts: SizeEditorTexts = {
  form: "Set the default quota",
  field: "New default quota",
  unit: "Default quota unit",
  save: "Save default quota",
  reset: "Use the API's setting",
  saved: (size) => `Default quota set to ${size}.`,
  resetDone: (size) => `Back on the API's setting, ${size}.`
};

describe("AdminSizeEditor", () => {
  it("isn't tied to an account: its copy comes whole from `texts`", async () => {
    const save = vi.fn<(bytes: number | null) => Promise<boolean>>();
    const wrapper = mount(AdminSizeEditor, {
      props: { bytes: 10 * GB, isCustom: true, saving: false, texts, save }
    });
    save.mockImplementation(async (bytes) => {
      await wrapper.setProps({ bytes: bytes ?? 5 * GB });
      return true;
    });
    const button = (name: string) =>
      wrapper.findAll("button").find((button) => button.text() === name)!;

    expect(wrapper.find("form").attributes("aria-label")).toBe("Set the default quota");
    expect(wrapper.find("label").text()).toBe("New default quota");
    // It shows "Unit", and names itself apart from another editor's on the page.
    expect(wrapper.find("select").attributes("aria-label")).toBe("Default quota unit");
    expect(button("Save default quota").exists()).toBe(true);

    await wrapper.find("input").setValue("20");
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(save).toHaveBeenCalledWith(20 * GB);
    expect(wrapper.find(".status").text()).toBe("Default quota set to 20 GB.");

    await button("Use the API's setting").trigger("click");
    await flushPromises();
    expect(save).toHaveBeenLastCalledWith(null);
    expect(wrapper.find(".status").text()).toBe("Back on the API's setting, 5 GB.");
  });

  it("drops a draft and its error once a reset leaves the size as it was", async () => {
    const save = vi.fn(async () => true);
    const wrapper = mount(AdminSizeEditor, {
      props: { bytes: 10 * GB, isCustom: true, saving: false, texts, save }
    });
    const input = wrapper.find("input");

    await input.setValue("abc");
    await input.trigger("blur");
    expect(wrapper.find(".field__error").exists()).toBe(true);

    await wrapper.findAll("button")[1]!.trigger("click");
    await flushPromises();
    expect(save).toHaveBeenCalledWith(null);
    expect((input.element as HTMLInputElement).value).toBe("10");
    expect(wrapper.find("select").element.value).toBe("GB");
    expect(wrapper.find(".status").text()).toBe("Back on the API's setting, 10 GB.");
    expect(wrapper.find("button[type='submit']").attributes("disabled")).toBeDefined();
    expect(wrapper.find(".field__error").exists()).toBe(false);
  });
});
