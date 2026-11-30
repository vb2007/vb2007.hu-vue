<script setup lang="ts">
import { RouterView } from "vue-router";
import AppNavbar from "@/components/layout/AppNavbar.vue";
import AppFooter from "@/components/layout/AppFooter.vue";
</script>

<template>
  <div class="shell">
    <a class="shell__skip" href="#main">Skip to content</a>
    <AppNavbar />
    <main id="main" class="shell__main">
      <RouterView v-slot="{ Component }">
        <Transition name="route" mode="out-in">
          <component :is="Component" />
        </Transition>
      </RouterView>
    </main>
    <AppFooter />
  </div>
</template>

<style scoped>
.shell {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  min-height: 100dvh;
}

.shell__main {
  flex: 1;
}

.shell__skip {
  position: absolute;
  left: var(--sp-4);
  top: -4rem;
  z-index: 100;
  padding: var(--sp-2) var(--sp-4);
  border-radius: var(--radius-sm);
  background: var(--c-key);
  color: var(--c-on-key);
  font-weight: 600;
  transition: top var(--dur-quick) var(--ease-out);
}

.shell__skip:focus {
  top: var(--sp-3);
}
</style>
