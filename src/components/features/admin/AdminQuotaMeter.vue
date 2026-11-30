<script setup lang="ts">
/** An account's used-of-quota as a stretch of line (the Route Measure Rule), with the figure above it. */
import { computed } from "vue";
import type { AdminUser } from "@/types/api/admin";
import { formatBytes } from "@/scripts/utility/sizeUtil";

const props = defineProps<{ user: AdminUser }>();

const usage = computed(() => props.user.uploads);
/** Nothing more fits once used reaches the quota, including a quota of 0. */
const isFull = computed(() => usage.value.usedBytes >= usage.value.quotaBytes);
const share = computed(() =>
  usage.value.quotaBytes ? Math.min(1, usage.value.usedBytes / usage.value.quotaBytes) : 1
);
</script>

<template>
  <div class="measure" :class="{ 'measure--full': isFull }">
    <p class="measure__figure">
      <span class="measure__used">{{ formatBytes(usage.usedBytes) }}</span>
      of {{ formatBytes(usage.quotaBytes) }}
    </p>
    <span
      class="measure__line segbar"
      role="meter"
      :aria-label="`Storage used by ${user.username}`"
      aria-valuemin="0"
      :aria-valuemax="usage.quotaBytes"
      :aria-valuenow="Math.min(usage.usedBytes, usage.quotaBytes)"
      :aria-valuetext="`${formatBytes(usage.usedBytes)} of ${formatBytes(usage.quotaBytes)}`"
      :style="{ '--share': share }"
      :class="{ 'measure__line--some': usage.usedBytes > 0 }"
    >
      <span class="measure__run" />
      <span class="measure__stop" />
    </span>
  </div>
</template>

<style scoped>
/* Used of quota as a segment meter, with the figure above it. */
.measure {
  display: grid;
  gap: var(--sp-2);
}

.measure__figure {
  font-size: var(--fs-sm);
  font-weight: 500;
  color: var(--c-ink-soft);
  font-variant-numeric: tabular-nums;
}

.measure__used {
  color: var(--c-ink);
  font-weight: 650;
}

.measure__line {
  --segs: 20;
  display: block;
  height: 0.5rem;
}

.measure__run {
  position: absolute;
  inset: 0 auto 0 0;
  width: calc(var(--share) * 100%);
  background: var(--c-signal);
}

/* True to scale, except that any use at all lights a few pixels. */
.measure__line--some .measure__run {
  width: max(0.25rem, calc(var(--share) * 100%));
}

.measure__stop {
  display: none;
}

/* Full: every segment lit, in red. */
.measure--full .measure__run {
  width: 100%;
  background: var(--c-danger);
}
</style>
