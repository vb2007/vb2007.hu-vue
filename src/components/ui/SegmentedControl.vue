<script setup lang="ts" generic="T extends string">
import { useId } from "vue";
import AppIcon, { type IconName } from "./AppIcon.vue";

export interface Segment<V extends string> {
  value: V;
  label: string;
  icon?: IconName;
}

/** A radio group drawn as joined keys: one choice at a time, arrow keys move between them. */
defineProps<{ legend: string; options: Segment<T>[]; size?: "md" | "sm"; hideLegend?: boolean }>();
const model = defineModel<T>({ required: true });
const name = useId();
</script>

<template>
  <fieldset class="segments" :class="`segments--${size ?? 'md'}`">
    <legend class="segments__legend" :class="{ 'visually-hidden': hideLegend }">
      {{ legend }}
    </legend>
    <div class="segments__row">
      <label v-for="option in options" :key="option.value" class="segment">
        <input
          v-model="model"
          class="segment__input"
          type="radio"
          :name="name"
          :value="option.value"
        />
        <span class="segment__key">
          <AppIcon v-if="option.icon" :name="option.icon" :size="size === 'sm' ? 16 : 18" />
          {{ option.label }}
        </span>
      </label>
    </div>
  </fieldset>
</template>

<style scoped>
.segments {
  display: grid;
  gap: var(--sp-2);
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.segments__legend {
  padding: 0;
  margin-bottom: var(--sp-2);
  font-size: var(--fs-sm);
  font-weight: 600;
  color: var(--c-ink-soft);
}

/* A sunk track; the chosen key is the one raised out of it. */
.segments__row {
  display: flex;
  gap: 2px;
  padding: 2px;
  border: var(--edge) solid var(--c-edge);
  border-radius: var(--radius-sm);
  background: var(--c-well);
  box-shadow: var(--shadow-sunk);
}

.segment {
  position: relative;
  display: flex;
  /* Share the width, but never squeeze a label against its edges. */
  flex: 1 1 auto;
}

.segment__input {
  position: absolute;
  opacity: 0;
  width: 1px;
  height: 1px;
}

.segment__key {
  display: inline-flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: var(--sp-2);
  min-height: 2.125rem;
  padding: 0 var(--sp-3);
  border-radius: calc(var(--radius-sm) - 2px);
  font-size: var(--fs-sm);
  font-weight: 620;
  white-space: nowrap;
  color: var(--c-ink-soft);
  cursor: pointer;
  transition:
    background-color var(--dur-quick) ease,
    box-shadow var(--dur-quick) ease,
    color var(--dur-quick) ease;
}

.segment__key svg {
  flex: none;
}

.segments--sm .segment__key {
  min-height: 1.75rem;
}

/* In a narrow query container (the uploads filter's and the dropzone's, on a phone), the keys give
   up some side padding before the strip would outgrow it. Without one, as in the paste viewer's
   toolbar, they keep it. */
@container (max-width: 16rem) {
  .segment__key {
    padding: 0 var(--sp-2);
  }
}

.segment:hover .segment__key {
  color: var(--c-ink);
}

.segment__input:checked + .segment__key {
  background: var(--c-panel);
  box-shadow:
    inset 0 1px 0 var(--c-highlight),
    0 1px 2px var(--c-cast);
  color: var(--c-ink);
}

.segment__input:focus-visible + .segment__key {
  outline: 2px solid var(--c-signal);
  outline-offset: 2px;
  position: relative;
  z-index: 1;
}
</style>
