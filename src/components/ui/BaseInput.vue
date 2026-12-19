<script setup lang="ts">
import { computed, useId } from "vue";

const props = defineProps<{
  label: string;
  type?: string;
  placeholder?: string;
  autocomplete?: string;
  autocapitalize?: string;
  /**
   * On the input itself: an attribute would land on the wrapper, which inputs no longer inherit.
   * The attribute's own values, since a boolean prop left out would turn into `false`.
   */
  spellcheck?: "true" | "false";
  hint?: string;
  error?: string;
  required?: boolean;
  mono?: boolean;
  inputmode?: "text" | "decimal" | "numeric";
  maxlength?: number;
  /** Ids of elements outside the field that also describe it, e.g. a status message above. */
  describedby?: string;
}>();

const model = defineModel<string>({ default: "" });
/** Leaving the field, which is when its problem starts to show (see useFormValidation). */
defineEmits<{ blur: [] }>();

const id = useId();
const describedBy = computed(() => {
  const ids = [];
  if (props.describedby) ids.push(props.describedby);
  if (props.hint) ids.push(`${id}-hint`);
  if (props.error) ids.push(`${id}-error`);
  return ids.join(" ") || undefined;
});
</script>

<template>
  <div class="field" :class="{ 'field--invalid': error }">
    <label class="field__label" :for="id">{{ label }}</label>
    <input
      :id="id"
      v-model="model"
      class="field__input"
      :class="{ 'field__input--mono': mono }"
      :type="type ?? 'text'"
      :placeholder="placeholder"
      :autocomplete="autocomplete"
      :autocapitalize="autocapitalize"
      :spellcheck="spellcheck"
      :inputmode="inputmode"
      :maxlength="maxlength"
      :required="required"
      :aria-invalid="error ? true : undefined"
      :aria-describedby="describedBy"
      @blur="$emit('blur')"
    />
    <p v-if="hint" :id="`${id}-hint`" class="field__hint">{{ hint }}</p>
    <!-- The slot is for an error with markup, e.g. a link; `error` still decides whether it shows. -->
    <p v-if="error" :id="`${id}-error`" class="field__error">
      <slot name="error">{{ error }}</slot>
    </p>
  </div>
</template>

<style scoped>
.field {
  display: grid;
  gap: var(--sp-2);
  /* A word longer than a narrow column ("authenticator" at 320 px with a large font) breaks. */
  overflow-wrap: anywhere;
  hyphens: auto;
}

.field__label {
  font-weight: 600;
  font-size: var(--fs-sm);
  color: var(--c-ink-soft);
}

.field__input {
  width: 100%;
  min-height: 2.5rem;
  padding: 0 var(--sp-3);
  border: var(--edge) solid var(--c-edge);
  border-radius: var(--radius-sm);
  background: var(--c-well);
  box-shadow: var(--shadow-sunk);
  color: var(--c-ink);
  transition:
    border-color var(--dur-quick) ease,
    box-shadow var(--dur-base) var(--ease-out),
    background-color var(--dur-quick) ease;
}

.field__input--mono {
  font-family: var(--font-code);
  font-size: var(--fs-code);
}

.field__input::placeholder {
  color: var(--c-ink-soft);
  opacity: 0.8;
}

.field__input:hover {
  border-color: var(--c-ink-soft);
}

.field__input:focus {
  outline: none;
  background: var(--c-panel);
  border-color: var(--c-green);
  box-shadow: var(--ring);
}

.field--invalid .field__input {
  border-color: var(--c-danger);
}

.field__hint {
  font-size: var(--fs-sm);
  color: var(--c-ink-soft);
}

.field__error {
  font-size: var(--fs-sm);
  font-weight: 600;
  color: var(--c-danger);
  animation: open var(--dur-base) var(--ease-out);
}

/* The global ring sits 2px out, which swallows the spaces and letters beside an inline link. */
.field__error :deep(a:focus-visible) {
  outline-width: 2px;
  outline-offset: 1px;
}
</style>
