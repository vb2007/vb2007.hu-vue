<script setup lang="ts">
import { isLoggedIn } from "@/scripts/authentication/authState";
import AccountPanel from "@/components/features/account/AccountPanel.vue";
import PageSection from "@/components/layout/PageSection.vue";
</script>

<template>
  <!-- Logged in, the panels sit side by side; the gate is one narrow board. -->
  <PageSection :width="isLoggedIn ? 'wide' : 'narrow'">
    <AccountPanel />
  </PageSection>
</template>
