<script setup lang="ts">
import { useClipboard } from "@/composables/useClipboard";
import AppIcon from "./AppIcon.vue";
import BaseButton from "./BaseButton.vue";

const props = withDefaults(
  defineProps<{
    value: string;
    /** Shown instead of `value`, e.g. without the protocol; copying always uses `value`. */
    display?: string;
    caption?: string;
    /** A quiet line under the link about it, e.g. that it's the user's existing one. */
    note?: string;
    againLabel?: string;
  }>(),
  { caption: "Your short link", againLabel: "Shorten another" }
);
const emit = defineEmits<{ again: [] }>();

const { copied, failed, copy } = useClipboard();
</script>

<template>
  <div class="slip">
    <p class="slip__caption">{{ caption }}</p>
    <a class="slip__link" :href="value" target="_blank" rel="noopener">{{ display ?? value }}</a>
    <p v-if="note" class="slip__note">{{ note }}</p>
    <div class="slip__actions">
      <BaseButton size="sm" @click="copy(props.value)">
        <AppIcon :name="copied ? 'check' : 'copy'" :size="18" />
        {{ copied ? "Copied" : failed ? "Copy failed" : "Copy link" }}
      </BaseButton>
      <BaseButton size="sm" variant="ghost" @click="emit('again')">{{ againLabel }}</BaseButton>
    </div>
    <p class="visually-hidden" role="status">{{ copied ? "Link copied to clipboard" : "" }}</p>
  </div>
</template>

<style scoped>
/* The result: a strip of label tape, printed out of the panel. */
.slip {
  position: relative;
  display: grid;
  gap: var(--sp-2);
  padding: var(--sp-4);
  border: var(--edge) solid var(--c-edge);
  border-radius: var(--radius-md);
  background: var(--c-well);
  box-shadow: var(--shadow-sunk);
  animation: print 520ms var(--ease-out) both;
}

.slip__caption,
.slip__note {
  font-size: var(--fs-sm);
  font-weight: 600;
  color: var(--c-ink-soft);
}

.slip__link {
  font-family: var(--font-code);
  font-size: clamp(0.9375rem, 0.85rem + 0.6vw, 1.125rem);
  font-weight: 600;
  color: var(--c-ink);
  overflow-wrap: anywhere;
  text-decoration-color: var(--c-signal);
}

.slip__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-3);
  margin-top: var(--sp-2);
}

@keyframes print {
  from {
    clip-path: inset(0 100% 0 0);
    opacity: 0.4;
  }
  to {
    clip-path: inset(-1rem);
    opacity: 1;
  }
}
</style>
