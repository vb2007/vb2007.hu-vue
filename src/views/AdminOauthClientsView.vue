<script setup lang="ts">
import AdminOauthClients from "@/components/features/admin/AdminOauthClients.vue";
import AdminPage from "@/components/features/admin/AdminPage.vue";
</script>

<template>
  <AdminPage width="medium">
    <div>
      <h1 class="section-title">OAuth clients</h1>
      <p class="section-lead">The apps that use vb2007.hu accounts, their secrets and scopes.</p>
    </div>
    <AdminOauthClients />
  </AdminPage>
</template>

<style scoped>
.section-title {
  margin-bottom: var(--sp-2);
}
</style>
