<script setup lang="ts">
import { RouterLink, type RouteLocationRaw } from "vue-router";

withDefaults(
  defineProps<{
    variant?: "primary" | "secondary" | "ghost";
    size?: "md" | "sm";
    /** A path, or a full location, e.g. with history state for the page it opens. */
    to?: RouteLocationRaw;
    href?: string;
    type?: "button" | "submit";
    loading?: boolean;
    disabled?: boolean;
    /**
     * Looks disabled but stays focusable and clickable, e.g. a submit key while the form has a
     * problem: pressing it shows what's missing, which a disabled key couldn't.
     */
    blocked?: boolean;
    error?: boolean;
    block?: boolean;
  }>(),
  { variant: "primary", size: "md", type: "button" }
);
</script>

<template>
  <component
    :is="to ? RouterLink : href ? 'a' : 'button'"
    v-bind="to ? { to } : href ? { href } : { type, disabled: disabled || loading }"
    class="btn"
    :class="[
      `btn--${variant}`,
      `btn--${size}`,
      {
        'btn--block': block,
        'btn--blocked': blocked,
        'btn--loading': loading,
        'btn--error': error
      }
    ]"
    :aria-disabled="(blocked && !to && !href) || undefined"
    :aria-busy="loading || undefined"
  >
    <span class="btn__label"><slot /></span>
  </component>
</template>

<style scoped>
.btn {
  --btn-bg: var(--c-key);
  --btn-fg: var(--c-on-key);
  --btn-edge: var(--c-key);
  --btn-depth: var(--c-key-deep);
  --lift: 2px;

  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--sp-2);
  /* The label stays on one line wherever it fits: a key never shrinks below it in a flex row or a
     grid track. Only in a narrower container does the key take the container's width, and the label
     wraps, within a word too if one alone is wider (a long host). */
  min-width: fit-content;
  max-width: 100%;
  min-height: 2.5rem;
  padding: var(--sp-2) var(--sp-4);
  border: var(--edge) solid var(--btn-edge);
  border-radius: var(--radius-sm);
  background: var(--btn-bg);
  color: var(--btn-fg);
  font-size: var(--fs-base);
  font-weight: 620;
  line-height: 1.2;
  text-align: center;
  text-decoration: none;
  text-wrap: balance;
  overflow-wrap: anywhere;
  cursor: pointer;
  /* A keycap: a top highlight, and an underside the press takes away. */
  box-shadow:
    inset 0 1px 0 oklch(1 0 0 / 0.16),
    0 var(--lift) 0 var(--btn-depth),
    0 0.5rem 0.875rem -0.5rem var(--c-cast);
  transform: translateY(0);
  transition:
    transform var(--dur-quick) var(--ease-out),
    box-shadow var(--dur-quick) var(--ease-out),
    background-color var(--dur-quick) ease,
    border-color var(--dur-quick) ease,
    color var(--dur-quick) ease;
}

.btn--sm {
  min-height: 2rem;
  padding: var(--sp-1) var(--sp-3);
  font-size: var(--fs-sm);
}

.btn--block {
  display: flex;
  width: 100%;
}

.btn--secondary {
  --btn-bg: var(--c-panel);
  --btn-fg: var(--c-ink);
  --btn-edge: var(--c-edge);
  --btn-depth: var(--c-hairline);
  box-shadow:
    inset 0 1px 0 var(--c-highlight),
    0 var(--lift) 0 var(--btn-depth);
}

.btn--ghost {
  --btn-bg: transparent;
  --btn-fg: var(--c-ink);
  --btn-edge: transparent;
  box-shadow: none;
}

.btn--primary:hover:not(:disabled, .btn--blocked) {
  --btn-bg: color-mix(in oklch, var(--c-key), var(--c-green) 22%);
}

.btn--secondary:hover:not(:disabled, .btn--blocked) {
  --btn-bg: var(--c-strip);
  --btn-edge: var(--c-ink-soft);
}

.btn--ghost:hover:not(:disabled, .btn--blocked) {
  --btn-bg: var(--c-wash);
}

.btn:active:not(:disabled, .btn--blocked) {
  transform: translateY(var(--lift));
  box-shadow:
    inset 0 1px 0 oklch(1 0 0 / 0.1),
    0 0 0 var(--btn-depth);
  transition-duration: 50ms;
}

.btn--ghost:active:not(:disabled, .btn--blocked) {
  transform: translateY(1px);
  box-shadow: none;
}

.btn:disabled,
.btn--blocked {
  --btn-bg: var(--c-well);
  --btn-fg: var(--c-ink-soft);
  --btn-edge: var(--c-hairline);
  box-shadow: none;
  cursor: not-allowed;
}

/* The page's key stays the darkest block even while it can't be pressed: flat and paler, not gone. */
.btn--primary:disabled,
.btn--primary.btn--blocked {
  --btn-bg: color-mix(in oklch, var(--c-key) 58%, var(--c-panel));
  --btn-fg: var(--c-on-key);
  --btn-edge: transparent;
}

.btn__label {
  display: inline;
}

/* The icon is part of the text, so it stays with the first line when the label wraps. Its margin,
   less the space after it, leaves the 0.5rem gap; the negative block margins keep it from growing
   the line, and the nudge centres it on the letters. */
.btn__label > :deep(svg) {
  display: inline-block;
  position: relative;
  top: -0.08em;
  margin-block: -1em;
  margin-right: calc(var(--sp-2) - 0.25em);
  vertical-align: middle;
}

/* An icon after the label (an arrow) keeps its gap on the other side. */
.btn__label > :deep(svg:last-child:not(:first-child)) {
  margin-right: 0;
  margin-left: calc(var(--sp-2) - 0.25em);
}

.btn--loading {
  cursor: progress;
}

.btn--loading .btn__label::after {
  content: "";
  display: inline-block;
  width: 0.85em;
  height: 0.85em;
  margin-left: var(--sp-2);
  vertical-align: -0.1em;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: 50%;
  animation: spin 700ms linear infinite;
}

.btn--error {
  animation: shake 360ms var(--ease-out);
  --btn-bg: var(--c-danger);
  --btn-fg: var(--c-panel);
  --btn-edge: var(--c-danger);
  --btn-depth: color-mix(in oklch, var(--c-danger), black 35%);
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes shake {
  20% {
    transform: translateX(-5px);
  }
  45% {
    transform: translateX(4px);
  }
  70% {
    transform: translateX(-2px);
  }
}
</style>
