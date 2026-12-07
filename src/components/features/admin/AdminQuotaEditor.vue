<script setup lang="ts">
/** Sets an account's upload quota, or puts it back on the default (`AdminSizeEditor`). */
import { Messages } from "@/constants/messages";
import type { AdminUser } from "@/types/api/admin";
import AdminSizeEditor from "./AdminSizeEditor.vue";

const props = defineProps<{
  user: AdminUser;
  saving: boolean;
  setQuota: (id: string, quotaBytes: number | null) => Promise<boolean>;
}>();

/**
 * Only for a new quota: an account already over its quota isn't warned about the quota it has.
 */
const belowUsage = (bytes: number) =>
  bytes < props.user.uploads.usedBytes
    ? `That's less than ${props.user.username} uses now. Nothing gets deleted, but their uploads stop until they free up space.`
    : undefined;
</script>

<template>
  <AdminSizeEditor
    :bytes="user.uploads.quotaBytes"
    :is-custom="user.uploads.hasCustomQuota"
    :saving="saving"
    :texts="Messages.Admin.quotaEditor(user.username)"
    :save="(bytes) => setQuota(user.id, bytes)"
    :hint="belowUsage"
  />
</template>
