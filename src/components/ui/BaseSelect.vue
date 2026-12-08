<script setup lang="ts" generic="T extends string">
import { useId } from "vue";
import AppIcon from "./AppIcon.vue";

defineProps<{
  label: string;
  options: { value: T; label: string }[];
  size?: "md" | "sm";
  /** Names the select for assistive tech in place of `label`, e.g. when two on a page share it. */
  accessibleName?: string;
}>();
const model = defineModel<T>({ required: true });
const id = useId();
</script>

<template>
  <div class="field" :class="`field--${size ?? 'md'}`">
    <label class="field__label" :for="id">{{ label }}</label>
    <div class="field__control">
      <select :id="id" v-model="model" class="field__select" :aria-label="accessibleName">
        <option v-for="option in options" :key="option.value" :value="option.value">
          {{ option.label }}
        </option>
      </select>
      <AppIcon name="chevron" :size="18" />
    </div>
  </div>
</template>

<style scoped>
.field {
  display: grid;
  gap: var(--sp-2);
}

.field__label {
  font-weight: 600;
  font-size: var(--fs-sm);
  color: var(--c-ink-soft);
}

.field__control {
  position: relative;
  display: grid;
  align-items: center;
}

.field__control svg {
  position: absolute;
  right: var(--sp-3);
  color: var(--c-ink-soft);
  pointer-events: none;
}

.field__select {
  width: 100%;
  min-height: 2.5rem;
  padding: 0 calc(var(--sp-3) + 1.5rem) 0 var(--sp-3);
  border: var(--edge) solid var(--c-edge);
  border-radius: var(--radius-sm);
  background: var(--c-panel);
  box-shadow:
    inset 0 1px 0 var(--c-highlight),
    0 2px 0 var(--c-hairline);
  color: var(--c-ink);
  appearance: none;
  cursor: pointer;
  transition:
    border-color var(--dur-quick) ease,
    box-shadow var(--dur-base) var(--ease-out),
    background-color var(--dur-quick) ease;
}

.field--sm .field__select {
  min-height: 2rem;
  font-size: var(--fs-sm);
}

.field__select:hover {
  border-color: var(--c-ink-soft);
}

.field__select:focus {
  outline: none;
  border-color: var(--c-green);
  box-shadow: var(--ring);
}
</style>
