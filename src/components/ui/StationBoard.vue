<script setup lang="ts">
withDefaults(
  defineProps<{
    title: string;
    as?: "h1" | "h2" | "h3";
    /** The title is only read out, e.g. where a switch in the head already names the panel. */
    titleHidden?: boolean;
  }>(),
  { as: "h2" }
);
</script>

<template>
  <section class="board">
    <header class="board__head">
      <component :is="as" class="board__title" :class="{ 'visually-hidden': titleHidden }">
        {{ title }}
      </component>
      <div v-if="$slots.aside" class="board__aside"><slot name="aside" /></div>
    </header>
    <div class="board__body"><slot /></div>
  </section>
</template>

<style scoped>
/* A unit: a raised panel with a label strip for its name and readout. */
.board {
  overflow: hidden;
  border: var(--edge) solid var(--c-hairline);
  border-radius: var(--radius-lg);
  background: var(--c-panel);
  box-shadow: var(--shadow-lift);
}

.board__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-2) var(--sp-4);
  min-height: 2.875rem;
  padding: var(--sp-2) var(--sp-4);
  border-bottom: var(--edge) solid var(--c-hairline);
  background: var(--c-strip);
}

.board__title {
  font-size: var(--fs-md);
  font-weight: 680;
  line-height: 1.2;
  letter-spacing: -0.01em;
}

.board__aside {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  min-width: 0;
}

.board__body {
  display: grid;
  /* A zero minimum, so wide content can't widen the column past the board, which would cut it off. */
  grid-template-columns: minmax(0, 1fr);
  gap: var(--sp-4);
  padding: var(--sp-4);
}

@media (min-width: 40rem) {
  .board__body {
    padding: var(--sp-5);
  }
}
</style>
