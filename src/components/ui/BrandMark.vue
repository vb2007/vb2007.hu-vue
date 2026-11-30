<template>
  <svg class="mark" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <!-- A rack front: three units in a frame, the top one's LED lit. -->
    <rect x="2" y="2" width="20" height="20" rx="4.5" fill="var(--c-on-chrome)" />
    <g fill="var(--c-chrome)">
      <rect x="5" y="5.5" width="14" height="3.4" rx="1" />
      <rect x="5" y="10.3" width="14" height="3.4" rx="1" />
      <rect x="5" y="15.1" width="14" height="3.4" rx="1" />
    </g>
    <circle cx="16.4" cy="7.2" r="1.05" fill="var(--c-led)" />
  </svg>
</template>

<style scoped>
.mark {
  width: 1.625rem;
  height: 1.625rem;
  flex: none;
}
</style>
