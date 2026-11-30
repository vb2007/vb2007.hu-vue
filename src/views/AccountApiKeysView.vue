<script setup lang="ts">
import { isLoggedIn } from "@/scripts/authentication/authState";
import ApiKeysPanel from "@/components/features/account/ApiKeysPanel.vue";
import PageSection from "@/components/layout/PageSection.vue";
</script>

<template>
  <PageSection :width="isLoggedIn ? 'medium' : 'narrow'">
    <ApiKeysPanel />
  </PageSection>
</template>
