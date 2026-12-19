<script setup lang="ts">
/**
 * The OAuth clients (vb2007/vb2007.hu-api#650): the list, "Create a client" under it, and new
 * secrets at the top, each shown once until it's saved. A secret shows before the list reloads, so a
 * slow or failed reload can't hold it back, and lives only here: never stored, put in a URL or
 * logged. One panel per client: rotating again replaces it, and deleting the client drops it.
 */
import { nextTick, onMounted, ref, useTemplateRef } from "vue";
import { Endpoints } from "@/constants/endpoints";
import { Messages } from "@/constants/messages";
import { useLatestRequest } from "@/composables/useLatestRequest";
import { apiRequest } from "@/scripts/api/client";
import type { AdminOauthClient, CreateOauthClientResponse } from "@/types/api/admin";
import ApiKeyTokenPanel from "@/components/features/account/ApiKeyTokenPanel.vue";
import AdminOauthClientForm from "@/components/features/admin/AdminOauthClientForm.vue";
import AdminOauthClientRow from "@/components/features/admin/AdminOauthClientRow.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import BaseButton from "@/components/ui/BaseButton.vue";
import StationBoard from "@/components/ui/StationBoard.vue";
import StatusMessage from "@/components/ui/StatusMessage.vue";

const clients = ref<AdminOauthClient[]>([]);
const loaded = ref(false);
const error = ref("");
const notice = ref<{ text: string; tone: "success" | "info" } | null>(null);
const secrets = ref<{ id: string; name: string; secret: string; rotated: boolean }[]>([]);
const creating = ref(false);
const latest = useLatestRequest();
const noticeMessage = useTemplateRef<InstanceType<typeof StatusMessage>>("noticeMessage");
const opener = useTemplateRef<InstanceType<typeof BaseButton>>("opener");
const secretList = useTemplateRef("secretList");

const load = async () => {
  const signal = latest.next();
  error.value = "";
  const result = await apiRequest(Endpoints.Admin.oauthClients, {
    failure: Messages.Admin.oauthClientsFailed,
    signal
  });
  if (signal.aborted) return;
  loaded.value = true;
  if (result.ok) clients.value = result.data.clients;
  else error.value = result.error;
};

onMounted(load);

const onStart = () => (notice.value = null);

/** Shows an outcome, focused, since the key it came from is gone; then the list catches up. */
const report = async (text: string, tone: "success" | "info") => {
  notice.value = { text, tone };
  await nextTick();
  noticeMessage.value?.$el.focus();
  await load();
};

/** A new secret, on show above the rest: its panel takes the focus. */
const showSecret = (id: string, name: string, secret: string, rotated: boolean) => {
  notice.value = null;
  secrets.value = [
    { id, name, secret, rotated },
    ...secrets.value.filter((each) => each.id !== id)
  ];
  return load();
};

const onCreated = ({ client, secret }: CreateOauthClientResponse) => {
  creating.value = false;
  return showSecret(client.id, client.name, secret, false);
};

/** Gone, or changed elsewhere: a secret on show may no longer work. */
const onGone = (id: string, text: string, tone: "success" | "info") => {
  secrets.value = secrets.value.filter((each) => each.id !== id);
  return report(text, tone);
};

/** Saved: its panel goes, and the focus moves to the next one still on show, else the create key. */
const onSecretSaved = async (id: string) => {
  secrets.value = secrets.value.filter((each) => each.id !== id);
  await nextTick();
  (secretList.value?.querySelector("h2") ?? opener.value?.$el)?.focus();
};

const startCreate = () => {
  creating.value = true;
  onStart();
};

const closeCreate = async () => {
  creating.value = false;
  await nextTick();
  opener.value?.$el.focus();
};
</script>

<template>
  <StationBoard title="OAuth clients">
    <template #aside>
      <p v-if="loaded && !error" class="readout">
        {{ clients.length }} {{ clients.length === 1 ? "client" : "clients" }}
      </p>
    </template>
    <div ref="secretList" class="secrets">
      <ApiKeyTokenPanel
        v-for="shown in secrets"
        :key="shown.secret"
        noun="secret"
        :heading="shown.rotated ? `New secret for ${shown.name}` : `Secret for ${shown.name}`"
        :name="shown.id"
        :message="Messages.Admin.oauthClientSecretNote"
        :token="shown.secret"
        @done="onSecretSaved(shown.id)"
      >
        <p class="intro">The API keeps only its hash, so a lost secret can only be rotated.</p>
      </ApiKeyTokenPanel>
    </div>
    <p class="intro">
      Apps that sign users in with their vb2007.hu account, or check the app scopes of their API
      keys. Clients set in the API's environment are read-only here.
    </p>
    <StatusMessage
      v-if="notice"
      ref="noticeMessage"
      class="notice"
      :tone="notice.tone"
      tabindex="-1"
      >{{ notice.text }}</StatusMessage
    >
    <StatusMessage v-if="error" tone="error">{{ error }}</StatusMessage>
    <p v-if="!loaded" class="intro">Loading the OAuth clients…</p>
    <ul v-else-if="clients.length" class="clients stagger" aria-label="OAuth clients">
      <AdminOauthClientRow
        v-for="client in clients"
        :key="client.id"
        :client="client"
        @start="onStart"
        @saved="report(Messages.Admin.oauthClientSaved($event.name), 'success')"
        @rotated="showSecret(client.id, client.name, $event, true)"
        @deleted="onGone(client.id, $event, 'success')"
        @changed="onGone(client.id, $event, 'info')"
      />
    </ul>
    <p v-else-if="!error" class="intro">No OAuth clients yet.</p>

    <AdminOauthClientForm v-if="creating" @created="onCreated" @cancel="closeCreate" />
    <BaseButton v-else ref="opener" class="open" size="sm" @click="startCreate">
      <AppIcon name="lock" :size="16" /> Create a client
    </BaseButton>
  </StationBoard>
</template>

<style scoped>
.notice {
  scroll-margin-top: calc(var(--nav-h) + var(--sp-4));
}

/* The panels are the board's own rows; the wrapper only lets the page find them. */
.secrets {
  display: contents;
}

.intro {
  max-width: 72ch;
  font-size: var(--fs-sm);
  color: var(--c-ink-soft);
}

.clients {
  display: grid;
  margin: 0;
  padding: 0;
  list-style: none;
  border-bottom: var(--edge) solid var(--c-hairline);
  container-type: inline-size;
}

.open {
  justify-self: start;
}
</style>
