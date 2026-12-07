import { describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import AdminSizeEditor from "@/components/features/admin/AdminSizeEditor.vue";
import { SIZE_UNITS } from "@/scripts/utility/sizeUtil";

const { GB } = SIZE_UNITS;

describe("AdminSizeEditor", () => {
  it("isn't tied to an account: it names what it sets, and its reset can be worded", async () => {
    const save = vi.fn<(bytes: number | null) => Promise<boolean>>();
    const wrapper = mount(AdminSizeEditor, {
      props: {
        bytes: 10 * GB,
        isCustom: true,
        saving: false,
        noun: "default quota",
        save,
        resetLabel: "Use the API's setting",
        resetDone: (size: string) => `Back on the API's setting, ${size}.`
      }
    });
    save.mockImplementation(async (bytes) => {
      await wrapper.setProps({ bytes: bytes ?? 5 * GB });
      return true;
    });

    expect(wrapper.find("form").attributes("aria-label")).toBe("Set the default quota");
    expect(wrapper.find("label").text()).toBe("New default quota");
    await wrapper.find("input").setValue("20");
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(save).toHaveBeenCalledWith(20 * GB);
    expect(wrapper.find(".status").text()).toBe("Default quota set to 20 GB.");

    const reset = wrapper
      .findAll("button")
      .find((button) => button.text() === "Use the API's setting")!;
    await reset.trigger("click");
    await flushPromises();
    expect(save).toHaveBeenLastCalledWith(null);
    expect(wrapper.find(".status").text()).toBe("Back on the API's setting, 5 GB.");
  });
});
