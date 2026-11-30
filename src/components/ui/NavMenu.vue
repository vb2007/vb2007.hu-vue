<script setup lang="ts">
/**
 * A group in the navbar: a key that opens its links under it. A disclosure, not an ARIA menu, so
 * its links stay ordinary links (Tab moves through them). It closes on Escape (focus back on the
 * key), on a press or focus anywhere else, and when the page changes.
 */
import { onBeforeUnmount, onMounted, ref, useId, useTemplateRef, watch } from "vue";
import { useRoute } from "vue-router";
import AppIcon from "./AppIcon.vue";

defineProps<{
  label: string;
  /** One of its pages is the current one, so the key carries "you are here". */
  current?: boolean;
  /** Which edge of the key the list lines up with; `end` for a key near the bar's right edge. */
  align?: "start" | "end";
}>();

const id = useId();
const route = useRoute();
const open = ref(false);
const root = useTemplateRef("root");
const key = useTemplateRef("key");

const close = () => {
  open.value = false;
};
const onEscape = (event: Event) => {
  if (!open.value) return;
  // This Escape is spent here: the bar's own menu, which also listens for it, stays as it is.
  event.stopPropagation();
  close();
  key.value!.focus();
};
const isOutside = (target: EventTarget | null) => !root.value!.contains(target as Node | null);
const onPress = (event: Event) => {
  if (isOutside(event.target)) close();
};
// Focus that moves on to something else closes it; focus that just goes (a click on the page) doesn't.
const onFocusout = (event: FocusEvent) => {
  if (event.relatedTarget && isOutside(event.relatedTarget)) close();
};

onMounted(() => document.addEventListener("pointerdown", onPress));
onBeforeUnmount(() => document.removeEventListener("pointerdown", onPress));
watch(() => route.fullPath, close);
</script>

<template>
  <div
    ref="root"
    class="menu"
    :class="[`menu--${align ?? 'start'}`, { 'menu--open': open }]"
    @keydown.esc="onEscape"
    @focusout="onFocusout"
  >
    <button
      ref="key"
      type="button"
      class="menu__key"
      :class="{ 'menu__key--current': current }"
      :aria-expanded="open"
      :aria-controls="id"
      @click="open = !open"
    >
      <slot name="label">{{ label }}</slot>
      <AppIcon class="menu__chevron" name="chevron" :size="14" />
    </button>
    <Transition name="menu">
      <div v-show="open" :id="id" class="menu__list">
        <slot :close="close" />
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.menu {
  position: relative;
}

.menu__key {
  display: inline-flex;
  align-items: center;
  gap: var(--sp-2);
  max-width: 100%;
  min-height: 2.125rem;
  padding: 0 var(--sp-3);
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--c-on-chrome-soft);
  font-weight: 560;
  cursor: pointer;
  transition:
    background-color var(--dur-quick) ease,
    color var(--dur-quick) ease;
}

.menu__key:hover,
.menu--open .menu__key,
.menu__key--current {
  color: var(--c-on-chrome);
}

.menu__key:hover,
.menu--open .menu__key {
  background: var(--c-chrome-raised);
}

.menu__key:focus-visible {
  outline-color: var(--c-led);
}

.menu__chevron {
  flex: none;
  transition: transform var(--dur-base) var(--ease-out);
}

.menu--open .menu__chevron {
  transform: rotate(180deg);
}

.menu__list {
  position: absolute;
  top: calc(100% + var(--sp-2));
  left: 0;
  z-index: 60;
  display: grid;
  gap: 2px;
  width: max-content;
  min-width: 100%;
  max-width: min(20rem, 90vw);
  padding: var(--sp-1);
  border: var(--edge) solid var(--c-hairline);
  border-radius: var(--radius-md);
  background: var(--c-panel);
  box-shadow: var(--shadow-pop);
  color: var(--c-ink);
  transform-origin: top left;
}

.menu--end .menu__list {
  left: auto;
  right: 0;
  transform-origin: top right;
}

.menu-enter-active {
  transition:
    opacity var(--dur-quick) ease,
    transform var(--dur-base) var(--ease-out);
}

.menu-leave-active {
  transition: opacity 80ms ease;
}

.menu-enter-from {
  opacity: 0;
  transform: translateY(-0.375rem) scale(0.97);
}

.menu-leave-to {
  opacity: 0;
}

/* An item: a link or a key, with an optional quiet second line. */
.menu__list :deep(a),
.menu__list :deep(button) {
  display: grid;
  gap: 0.125rem;
  width: 100%;
  padding: var(--sp-2) var(--sp-3);
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--c-ink);
  font-weight: 560;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
  transition: background-color var(--dur-quick) ease;
}

.menu__list :deep(a:hover),
.menu__list :deep(button:hover) {
  background: var(--c-wash);
}

.menu__list :deep(a[aria-current="page"]) {
  background: var(--c-strip);
  color: var(--c-green);
}

.menu__list :deep(a small),
.menu__list :deep(button small) {
  font-size: var(--fs-sm);
  font-weight: 400;
  color: var(--c-ink-soft);
}

.menu__list :deep(hr) {
  height: 1px;
  margin: var(--sp-1) 0;
  border: 0;
  background: var(--c-hairline);
}

/* In the drawer, a group opens in place under its key instead of floating over the page. */
@media (max-width: 60rem) {
  .menu__key {
    width: 100%;
    min-height: 2.75rem;
  }

  .menu__chevron {
    margin-left: auto;
  }

  .menu__list,
  .menu--end .menu__list {
    position: static;
    width: auto;
    max-width: none;
    margin-top: var(--sp-1);
    border-color: var(--c-chrome-edge);
    background: var(--c-chrome-raised);
    box-shadow: none;
    color: var(--c-on-chrome);
  }

  .menu__list :deep(a),
  .menu__list :deep(button) {
    min-height: 2.75rem;
    align-content: center;
    color: var(--c-on-chrome);
  }

  .menu__list :deep(a:hover),
  .menu__list :deep(button:hover),
  .menu__list :deep(a[aria-current="page"]) {
    background: var(--c-chrome);
    color: var(--c-on-chrome);
  }

  .menu__list :deep(a small),
  .menu__list :deep(button small) {
    color: var(--c-on-chrome-soft);
  }

  .menu__list :deep(hr) {
    background: var(--c-chrome-edge);
  }
}
</style>
