<script setup lang="ts">
import { RouterLink } from "vue-router";
import type { Stop } from "@/constants/stops";
import AppIcon from "@/components/ui/AppIcon.vue";

/**
 * A list of destinations: one row per page, each carrying its own description and way in.
 * Nothing is shared between rows, so pointing at one never changes another. Grows with the data.
 */
defineProps<{ stops: Stop[] }>();
</script>

<template>
  <ul class="directory">
    <li
      v-for="(stop, index) in stops"
      :key="stop.id"
      class="directory__item"
      :style="{ '--i': index }"
    >
      <RouterLink v-if="stop.status === 'open'" :to="stop.to" class="sign sign--open">
        <span class="led sign__marker" aria-hidden="true" />
        <span class="sign__name">{{ stop.label }}</span>
        <span class="sign__blurb">{{ stop.blurb }}</span>
        <span class="sign__way" aria-hidden="true">
          <AppIcon name="arrow" :size="18" />
        </span>
      </RouterLink>
      <div v-else class="sign sign--planned">
        <span class="led led--off sign__marker" aria-hidden="true" />
        <span class="sign__name">{{ stop.label }}</span>
        <span class="sign__blurb">{{ stop.blurb }}</span>
        <span class="sign__chip">Planned</span>
      </div>
    </li>
  </ul>
</template>

<style scoped>
.directory {
  display: grid;
  /* A zero minimum, so a long name or description wraps instead of widening the list. */
  grid-template-columns: minmax(0, 1fr);
  margin: 0;
  padding: 0;
  list-style: none;
  overflow: hidden;
  border: var(--edge) solid var(--c-hairline);
  border-radius: var(--radius-lg);
  background: var(--c-panel);
  box-shadow: var(--shadow-lift);
}

.directory__item + .directory__item {
  border-top: var(--edge) solid var(--c-hairline);
}

.sign {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  grid-template-areas:
    "marker name way"
    ". blurb way";
  align-items: center;
  gap: 0 var(--sp-3);
  padding: var(--sp-3) var(--sp-4);
  color: var(--c-ink);
  text-decoration: none;
  animation: row-in var(--dur-base) var(--ease-out) backwards;
  animation-delay: calc(var(--i) * 40ms);
}

.sign__marker {
  grid-area: marker;
}

.sign__name {
  grid-area: name;
  font-weight: 650;
}

.sign__blurb {
  grid-area: blurb;
  font-size: var(--fs-sm);
  color: var(--c-ink-soft);
  text-wrap: pretty;
}

.sign__way,
.sign__chip {
  grid-area: way;
  justify-self: end;
}

.sign__way {
  color: var(--c-ink-soft);
  transition:
    transform var(--dur-base) var(--ease-out),
    color var(--dur-quick) ease;
}

.sign--open {
  transition: background-color var(--dur-quick) ease;
}

.sign--open:hover {
  background: var(--c-strip);
}

.sign--open:hover .sign__way {
  color: var(--c-ink);
  transform: translateX(0.25rem);
}

.sign--open:focus-visible {
  outline-offset: -3px;
  border-radius: var(--radius-lg);
}

.sign--planned .sign__name {
  color: var(--c-ink-soft);
}

.sign__chip {
  font-family: var(--font-code);
  font-size: var(--fs-xs);
  color: var(--c-ink-soft);
  white-space: nowrap;
}

/* Wide enough for one line: LED, name, description, way in. */
@media (min-width: 46rem) {
  .sign {
    grid-template-columns: auto 10rem minmax(0, 1fr) auto;
    grid-template-areas: "marker name blurb way";
    gap: var(--sp-4);
  }

  .sign__blurb {
    font-size: var(--fs-base);
  }
}
</style>
