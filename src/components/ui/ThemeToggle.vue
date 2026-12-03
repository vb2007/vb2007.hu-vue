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
  --side: 2.25rem;
  display: grid;
  place-items: start center;
  flex: none;
  width: var(--side);
  height: var(--side);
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

/*
 * Two icons stacked in a column, each centred in a slot as tall as the button's inside, so the
 * theme slides the right one into the window by exactly one slot. That holds only while the
 * button's `place-items` starts the column at the top: `center` or `stretch` would break it.
 */
.toggle__icon {
  display: grid;
  grid-auto-rows: calc(var(--side) - 2 * var(--edge));
  place-items: center;
  transition: transform var(--dur-slow) var(--ease-out);
}

.toggle__icon--dark {
  transform: translateY(-50%);
}
</style>
