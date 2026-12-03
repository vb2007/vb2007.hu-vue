<script setup lang="ts">
/**
 * A state as an LED and its word: `ok` is lit, `danger` red, `muted` hollow. The icon is kept in
 * the markup for the tones that had one, but the LED is what shows.
 */
import AppIcon, { type IconName } from "./AppIcon.vue";

withDefaults(defineProps<{ tone?: "ok" | "danger" | "muted"; icon?: IconName }>(), {
  tone: "muted",
  icon: undefined
});
</script>

<template>
  <span class="pill" :class="`pill--${tone}`">
    <AppIcon v-if="icon" :name="icon" :size="14" />
    <slot />
  </span>
</template>

<style scoped>
/* A state as an LED and its word: lit for ok, red for a fault, hollow for off. */
.pill {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  font-size: var(--fs-sm);
  font-weight: 620;
  white-space: nowrap;
  vertical-align: middle;
}

.pill::before {
  content: "";
  flex: none;
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 50%;
  background: currentColor;
}

/* The LED says it; the icon stays for the pills that carry no word-level cue of their own. */
.pill :deep(svg) {
  display: none;
}

.pill--ok {
  color: var(--c-ink);
}

.pill--ok::before {
  background: var(--c-signal);
}

.pill--danger {
  color: var(--c-danger);
}

.pill--muted {
  color: var(--c-ink-soft);
}

.pill--muted::before {
  background: transparent;
  border: var(--led-edge) solid currentColor;
}
</style>
