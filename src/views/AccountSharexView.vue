<script setup lang="ts">
import { isLoggedIn } from "@/scripts/authentication/authState";
import SharexPanel from "@/components/features/account/SharexPanel.vue";
import PageSection from "@/components/layout/PageSection.vue";
</script>

<template>
  <PageSection :width="isLoggedIn ? 'medium' : 'narrow'">
    <SharexPanel />
  </PageSection>
</template>
