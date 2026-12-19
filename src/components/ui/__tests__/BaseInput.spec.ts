import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import BaseInput from "@/components/ui/BaseInput.vue";
import { Limits } from "@/constants/limits";

describe("BaseInput", () => {
  it("renders a plain labelled text input by default", () => {
    const wrapper = mount(BaseInput, { props: { label: "Name" } });
    const input = wrapper.find("input");

    expect(wrapper.find("label").text()).toBe("Name");
    expect(wrapper.find("label").attributes("for")).toBe(input.attributes("id"));
    expect(input.attributes("type")).toBe("text");
    expect(input.attributes("aria-invalid")).toBeUndefined();
    expect(input.attributes("aria-describedby")).toBeUndefined();
    expect(input.attributes("maxlength")).toBeUndefined();
    expect(input.attributes("spellcheck")).toBeUndefined();
    expect(input.classes()).not.toContain("field__input--mono");
    expect(wrapper.find(".field__hint").exists()).toBe(false);
    expect(wrapper.find(".field__error").exists()).toBe(false);
  });

  it("passes the input attributes through", () => {
    const wrapper = mount(BaseInput, {
      props: {
        label: "E-mail",
        type: "email",
        placeholder: "me@example.com",
        autocomplete: "email",
        autocapitalize: "off",
        spellcheck: "false",
        required: true,
        mono: true,
        maxlength: Limits.Email.maxLength
      }
    });
    const input = wrapper.find("input");

    expect(input.attributes()).toMatchObject({
      type: "email",
      placeholder: "me@example.com",
      autocomplete: "email",
      autocapitalize: "off",
      spellcheck: "false",
      maxlength: String(Limits.Email.maxLength)
    });
    expect(input.attributes("required")).toBeDefined();
    expect(input.classes()).toContain("field__input--mono");
  });

  it("lets the error slot replace the error text, under the same id", () => {
    const wrapper = mount(BaseInput, {
      props: { label: "E-mail", error: "Taken. Log in." },
      slots: { error: 'Taken. <a href="/login">Log in</a>.' }
    });
    const error = wrapper.find(".field__error");

    expect(error.text()).toBe("Taken. Log in.");
    expect(error.find("a").attributes("href")).toBe("/login");
    expect(wrapper.find("input").attributes("aria-describedby")).toBe(error.attributes("id"));
  });

  it("shows no error, slot or not, while the field has none", () => {
    const wrapper = mount(BaseInput, {
      props: { label: "E-mail" },
      slots: { error: "Taken." }
    });

    expect(wrapper.find(".field__error").exists()).toBe(false);
    expect(wrapper.text()).not.toContain("Taken.");
  });

  it("describes the input with its hint and error", () => {
    const wrapper = mount(BaseInput, {
      props: { label: "URL", hint: "Include https://", error: "Invalid URL" }
    });
    const input = wrapper.find("input");
    const hint = wrapper.find(".field__hint");
    const error = wrapper.find(".field__error");

    expect(hint.text()).toBe("Include https://");
    expect(error.text()).toBe("Invalid URL");
    expect(input.attributes("aria-describedby")).toBe(
      `${hint.attributes("id")} ${error.attributes("id")}`
    );
    expect(input.attributes("aria-invalid")).toBe("true");
    expect(wrapper.classes()).toContain("field--invalid");
  });

  it("adds outside descriptions before its own hint", () => {
    const wrapper = mount(BaseInput, {
      props: { label: "Code", hint: "6 digits", describedby: "sent-note" }
    });

    expect(wrapper.find("input").attributes("aria-describedby")).toBe(
      `sent-note ${wrapper.find(".field__hint").attributes("id")}`
    );
  });

  it("describes the input with just a hint", () => {
    const wrapper = mount(BaseInput, { props: { label: "URL", hint: "Include https://" } });

    expect(wrapper.find("input").attributes("aria-describedby")).toBe(
      wrapper.find(".field__hint").attributes("id")
    );
  });

  it("supports v-model", async () => {
    const wrapper = mount(BaseInput, {
      props: {
        label: "Name",
        modelValue: "old",
        "onUpdate:modelValue": (value: string) => wrapper.setProps({ modelValue: value })
      }
    });
    expect(wrapper.find("input").element.value).toBe("old");

    await wrapper.find("input").setValue("new");

    expect(wrapper.props("modelValue")).toBe("new");
  });

  it("says when the field is left", async () => {
    const wrapper = mount(BaseInput, { props: { label: "Name" } });

    await wrapper.find("input").trigger("blur");

    expect(wrapper.emitted("blur")).toHaveLength(1);
  });
});
