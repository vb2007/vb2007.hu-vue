<script setup lang="ts">
/**
 * One row of the account page's Actions: a tile with its mark, the name, a note on what it does
 * (when given), then its key (`#key`). A form or confirmation that opens in place goes in `#panel`,
 * under the key and stretched to the row's width, like the Account board's rows.
 */
import AppIcon, { type IconName } from "@/components/ui/AppIcon.vue";

defineProps<{ title: string; icon: IconName }>();
</script>

<template>
  <div class="action">
    <span class="action__mark"><AppIcon :name="icon" :size="20" /></span>
    <div class="action__main">
      <h3 class="action__name">{{ title }}</h3>
      <p v-if="$slots.default" class="action__note"><slot /></p>
      <div v-if="$slots.key" class="action__keys"><slot name="key" /></div>
      <slot name="panel" />
    </div>
  </div>
</template>

<style scoped>
.action {
  display: flex;
  align-items: flex-start;
  gap: var(--sp-3);
  padding: var(--sp-3) 0;
  border-bottom: var(--edge) solid var(--c-hairline);
  /* The row measures itself, to put its key under the note when it's narrow. */
  container-type: inline-size;
}

.action__mark {
  flex: none;
  margin-top: 0.125rem;
  color: var(--c-ink-soft);
}

.action__main {
  flex: 1;
  min-width: 0;
  display: grid;
  /* Name and note on the left, the row's key on the right; whatever it opens takes the full row. */
  grid-template-columns: minmax(0, 1fr) auto;
  justify-items: start;
  gap: var(--sp-1) var(--sp-4);
}

.action__name {
  font-size: var(--fs-base);
  font-weight: 650;
  line-height: 1.3;
}

.action__note {
  font-size: var(--fs-sm);
  color: var(--c-ink-soft);
}

.action__keys {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-2);
}
.action__main > :deep(*) {
  grid-column: 1 / -1;
}

.action__main > .action__name,
.action__main > .action__note {
  grid-column: 1;
}

.action__main > .action__keys {
  grid-column: 2;
  grid-row: 1 / span 2;
  align-self: center;
  justify-self: end;
}

@container (max-width: 34rem) {
  .action__main > .action__keys {
    grid-column: 1;
    grid-row: auto;
    justify-self: start;
    margin-top: var(--sp-1);
  }
}
</style>
