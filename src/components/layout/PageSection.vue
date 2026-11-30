<script setup lang="ts">
withDefaults(defineProps<{ width?: "wide" | "medium" | "narrow" }>(), { width: "wide" });
</script>

<template>
  <section class="page" :class="`page--${width}`">
    <slot />
  </section>
</template>

<style scoped>
.page {
  width: 100%;
  margin: 0 auto;
  padding: var(--sp-6) var(--page-gutter) 0;
}

.page--wide {
  max-width: var(--page-max);
}

.page--medium {
  max-width: 62rem;
}

.page--narrow {
  max-width: 32rem;
}
</style>
