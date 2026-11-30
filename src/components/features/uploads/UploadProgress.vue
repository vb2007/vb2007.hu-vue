<script setup lang="ts">
import { computed } from "vue";
import type { QueueStatus } from "@/composables/useUploadQueue";

/** The file's journey as a stretch of line: departure ring, the train's head, arrival ring. */
const props = defineProps<{ progress: number; status: QueueStatus; label: string }>();
const percent = computed(() => Math.round(props.progress * 100));
</script>

<template>
  <div
    class="track"
    :class="`track--${status}`"
    role="progressbar"
    :aria-label="label"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-valuenow="percent"
    :style="{ '--progress': progress }"
  >
    <span class="track__stop track__stop--from" />
    <span class="track__rail segbar">
      <span class="track__run"><span class="track__head" /></span>
    </span>
    <span class="track__stop track__stop--to" />
  </div>
</template>

<style scoped>
/* The file's way up as a segment meter: segments light as the bytes go. */
.track {
  --segs: 24;

  width: 100%;
}

.track__stop,
.track__head {
  display: none;
}

.track__rail {
  display: block;
  height: 0.5rem;
}

/* A full-width run slid in from the left, so progress moves on transform alone. */
.track__run {
  position: absolute;
  inset: 0;
  background: var(--c-signal);
  transform: translateX(calc((var(--progress) - 1) * 100%));
  transition: transform var(--dur-base) var(--ease-out);
}

/* Still going: the lit run breathes, like an activity LED. */
.track--uploading .track__run {
  animation: activity 1.1s ease-in-out infinite alternate;
}

.track--done .track__run {
  background: var(--c-green);
}

.track--failed .track__run {
  background: var(--c-danger);
}

.track--cancelled .track__run {
  background: var(--c-ink-soft);
}

@keyframes activity {
  to {
    opacity: 0.6;
  }
}
</style>
