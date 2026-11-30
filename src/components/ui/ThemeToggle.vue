<script setup lang="ts">
import { computed } from "vue";
import { setTheme, isDarkMode } from "@/scripts/utility/themeState";
import { THEMES } from "@/constants/theme";
import AppIcon from "./AppIcon.vue";

const label = computed(() => (isDarkMode.value ? "Switch to light theme" : "Switch to dark theme"));

const toggleTheme = () => {
  setTheme(isDarkMode.value ? THEMES.LIGHT : THEMES.DARK);
};
</script>

<template>
  <button class="toggle" type="button" :aria-label="label" :title="label" @click="toggleTheme">
    <span class="toggle__icon" :class="{ 'toggle__icon--dark': isDarkMode }">
      <AppIcon name="sun" :size="22" />
      <AppIcon name="moon" :size="22" />
    </span>
  </button>
</template>

<style scoped>
.toggle {
  display: grid;
  place-items: start center;
  flex: none;
  width: 2.25rem;
  height: 2.25rem;
  padding: 0;
  border: var(--edge) solid var(--c-chrome-edge);
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--c-on-chrome);
  overflow: hidden;
  cursor: pointer;
  transition:
    transform var(--dur-quick) var(--ease-out),
    background-color var(--dur-quick) ease;
}

.toggle:hover {
  background: var(--c-chrome-raised);
}

.toggle:active {
  transform: translateY(1px);
}

.toggle:focus-visible {
  outline-color: var(--c-led);
}

/* Two icons stacked in a column; the theme slides the right one into the window. */
.toggle__icon {
  display: grid;
  gap: 1.5rem;
  transform: translateY(0.4375rem);
  transition: transform var(--dur-slow) var(--ease-out);
}

.toggle__icon--dark {
  transform: translateY(-2.1875rem);
}
</style>
