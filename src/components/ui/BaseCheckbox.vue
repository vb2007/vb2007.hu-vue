<script setup lang="ts">
import { useId } from "vue";
import AppIcon from "./AppIcon.vue";

defineProps<{
  label: string;
  /** Ids of elements outside the box that describe it, e.g. a hint under it. */
  describedby?: string;
}>();
const model = defineModel<boolean>({ default: false });
const id = useId();
</script>

<template>
  <label class="check" :for="id">
    <input
      :id="id"
      v-model="model"
      class="check__input"
      type="checkbox"
      :aria-describedby="describedby"
    />
    <span class="check__box"><AppIcon name="check" :size="16" /></span>
    <span class="check__label">{{ label }}</span>
  </label>
</template>

<style scoped>
.check {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  cursor: pointer;
  font-size: var(--fs-sm);
}

.check__input {
  position: absolute;
  opacity: 0;
  width: 1px;
  height: 1px;
}

/* A port: sunk while empty, plugged and lit once ticked. */
.check__box {
  display: grid;
  place-items: center;
  flex: none;
  width: 1.25rem;
  height: 1.25rem;
  border: var(--edge) solid var(--c-edge);
  border-radius: var(--radius-xs);
  background: var(--c-well);
  box-shadow: var(--shadow-sunk);
  color: transparent;
  transition:
    background-color var(--dur-quick) ease,
    border-color var(--dur-quick) ease,
    color var(--dur-quick) ease;
}

.check__box :deep(svg) {
  transform: scale(0.4);
  transition: transform var(--dur-base) var(--ease-out);
}

.check:hover .check__box {
  border-color: var(--c-ink-soft);
}

.check__input:checked + .check__box {
  background: var(--c-green);
  border-color: var(--c-green);
  box-shadow: none;
  color: var(--c-on-green);
}

.check__input:checked + .check__box :deep(svg) {
  transform: scale(1);
}

.check__input:focus-visible + .check__box {
  outline: 2px solid var(--c-signal);
  outline-offset: 2px;
}
</style>
