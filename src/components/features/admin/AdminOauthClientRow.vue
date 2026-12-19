<script setup lang="ts">
/**
 * One OAuth client (vb2007/vb2007.hu-api#650): its name and id, redirect URIs, scopes and dates,
 * then Edit (`AdminOauthClientForm`), Rotate secret and Delete. Rotating and deleting break the
 * apps that use the client at once, so each asks first, in place, saying what goes. An `env` client
 * is the API's environment's, read-only: it has no keys.
 */
import { computed, nextTick, ref, useTemplateRef } from "vue";
import { Endpoints } from "@/constants/endpoints";
import { HttpStatus } from "@/constants/http";
import { Messages } from "@/constants/messages";
import { apiRequest } from "@/scripts/api/client";
import { formatDateTime } from "@/scripts/utility/dateUtil";
import type { AdminOauthClient } from "@/types/api/admin";
import AdminOauthClientForm from "@/components/features/admin/AdminOauthClientForm.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import BaseButton from "@/components/ui/BaseButton.vue";
import StatusMessage from "@/components/ui/StatusMessage.vue";
import StatusPill from "@/components/ui/StatusPill.vue";

const props = defineProps<{ client: AdminOauthClient }>();
const emit = defineEmits<{
  /** A form or confirmation opened: older notices go. */
  start: [];
  saved: [client: AdminOauthClient];
  rotated: [secret: string];
  deleted: [message: string];
  /** The API's 404 or 409: deleted elsewhere meanwhile, or not the database's to change. */
  changed: [message: string];
}>();

const open = ref<"edit" | "rotate" | "delete" | null>(null);
const busy = ref(false);
const error = ref("");
const keys = useTemplateRef("keys");
const confirmKey = useTemplateRef<InstanceType<typeof BaseButton>>("confirmKey");

const isReadOnly = computed(() => props.client.source === "env");
const appScopes = computed(() => props.client.scopes.map((scope) => `${props.client.id}:${scope}`));
const dates = computed(() => {
  const { createdAt, updatedAt } = props.client;
  const facts = [];
  if (createdAt) facts.push(`Created ${formatDateTime(createdAt)}`);
  if (updatedAt && updatedAt !== createdAt) facts.push(`changed ${formatDateTime(updatedAt)}`);
  return facts.join(" · ");
});

/** What a delete takes with it, after the question. */
const deleteNote = computed(() => {
  const scopes = appScopes.value;
  const fromKeys = scopes.length
    ? `, and ${scopes.join(", ")} ${scopes.length === 1 ? "is" : "are"} removed from every API key that holds ${scopes.length === 1 ? "it" : "them"}`
    : "";
  return `Its pending sign-in codes and tokens go with it${fromKeys}. Apps that use it stop working. It can't be undone.`;
});

const start = async (what: "edit" | "rotate" | "delete") => {
  error.value = "";
  open.value = what;
  emit("start");
  if (what === "edit") return;
  await nextTick();
  confirmKey.value?.$el.focus();
};

/** Back to the row's keys, the focus on the one that opened it. */
const close = async () => {
  const was = open.value;
  open.value = null;
  error.value = "";
  await nextTick();
  keys.value?.querySelector<HTMLElement>(`[data-key="${was}"]`)?.focus();
};

const cancel = () => {
  if (!busy.value) return close();
};

const onSaved = (client: AdminOauthClient) => {
  open.value = null;
  emit("saved", client);
};

const onChanged = (message: string) => {
  open.value = null;
  emit("changed", message);
};

const rotate = () =>
  apiRequest(Endpoints.Admin.rotateOauthClientSecret, {
    params: { id: props.client.id },
    failure: Messages.Admin.rotateOauthClientSecretFailed,
    quietStatuses: [HttpStatus.NotFound, HttpStatus.Conflict]
  });

const remove = () =>
  apiRequest(Endpoints.Admin.deleteOauthClient, {
    params: { id: props.client.id },
    failure: Messages.Admin.deleteOauthClientFailed,
    quietStatuses: [HttpStatus.NotFound, HttpStatus.Conflict]
  });

const confirm = async () => {
  const isRotate = open.value === "rotate";
  busy.value = true;
  error.value = "";
  const result = isRotate ? await rotate() : await remove();
  busy.value = false;
  if (result.ok) {
    open.value = null;
    if ("secret" in result.data) emit("rotated", result.data.secret);
    else emit("deleted", result.data.message);
  } else if (result.status === HttpStatus.NotFound || result.status === HttpStatus.Conflict) {
    onChanged(result.error);
  } else {
    error.value = result.error;
    // The key was disabled while it worked, which dropped the focus.
    await nextTick();
    confirmKey.value?.$el.focus();
  }
};
</script>

<template>
  <li class="client">
    <span class="client__mark"><AppIcon name="lock" :size="20" /></span>
    <div class="client__main">
      <div class="client__head">
        <h3 class="client__name">{{ client.name }}</h3>
        <StatusPill v-if="isReadOnly" icon="lock">Read-only</StatusPill>
        <StatusPill v-if="client.accountStatus" icon="shield"> Account status </StatusPill>
      </div>
      <p class="client__id"><span class="visually-hidden">Client id: </span>{{ client.id }}</p>

      <dl class="client__facts">
        <div class="client__fact">
          <dt>Redirect URIs</dt>
          <dd v-if="client.redirectUris.length">
            <ul class="client__list">
              <li v-for="uri in client.redirectUris" :key="uri" class="client__uri">{{ uri }}</li>
            </ul>
          </dd>
          <dd v-else class="client__none">None: server to server only</dd>
        </div>
        <div class="client__fact">
          <dt>App scopes</dt>
          <dd v-if="appScopes.length">
            <ul class="client__list client__list--chips">
              <li v-for="scope in appScopes" :key="scope" class="client__scope">{{ scope }}</li>
            </ul>
          </dd>
          <dd v-else class="client__none">None</dd>
        </div>
      </dl>
      <p v-if="isReadOnly" class="client__note">
        Set in the API's environment: change it there, not here.
      </p>
      <p v-else-if="dates" class="client__note">{{ dates }}</p>

      <AdminOauthClientForm
        v-if="open === 'edit'"
        :client="client"
        @saved="onSaved"
        @changed="onChanged"
        @cancel="close"
      />
      <form
        v-else-if="open"
        class="client__confirm"
        novalidate
        @submit.prevent="confirm"
        @keydown.esc="cancel"
      >
        <p v-if="open === 'rotate'" class="client__confirm-text">
          Rotate <strong>{{ client.name }}</strong>'s secret? The current one stops working at once,
          so the client can't sign anyone in or check keys until it has the new one, which shows
          here once.
        </p>
        <p v-else class="client__confirm-text">
          Delete <strong>{{ client.name }}</strong> ({{ client.id }})? {{ deleteNote }}
        </p>
        <StatusMessage v-if="error" tone="error">{{ error }}</StatusMessage>
        <div class="client__keys">
          <BaseButton ref="confirmKey" type="submit" size="sm" error :loading="busy">
            <template v-if="open === 'rotate'">{{ busy ? "Rotating" : "Rotate secret" }}</template>
            <template v-else>{{ busy ? "Deleting" : `Delete ${client.name}` }}</template>
          </BaseButton>
          <BaseButton size="sm" variant="ghost" :disabled="busy" @click="cancel">Cancel</BaseButton>
        </div>
      </form>
      <div v-else-if="!isReadOnly" ref="keys" class="client__keys">
        <BaseButton
          size="sm"
          variant="secondary"
          data-key="edit"
          :aria-label="`Edit ${client.name}`"
          @click="start('edit')"
        >
          <AppIcon name="pencil" :size="16" /> Edit
        </BaseButton>
        <BaseButton
          size="sm"
          variant="secondary"
          data-key="rotate"
          :aria-label="`Rotate ${client.name}'s secret`"
          @click="start('rotate')"
        >
          <AppIcon name="key" :size="16" /> Rotate secret
        </BaseButton>
        <BaseButton
          size="sm"
          variant="ghost"
          data-key="delete"
          :aria-label="`Delete ${client.name}`"
          @click="start('delete')"
        >
          <AppIcon name="trash" :size="16" /> Delete
        </BaseButton>
      </div>
    </div>
  </li>
</template>

<style scoped>
/* Like an API key's row. */
.client {
  display: flex;
  align-items: flex-start;
  gap: var(--sp-3);
  padding: var(--sp-4) 0;
  border-top: var(--edge) solid var(--c-hairline);
}

.client__mark {
  flex: none;
  margin-top: 0.125rem;
  color: var(--c-ink-soft);
}

.client__main {
  flex: 1;
  min-width: 0;
  display: grid;
  justify-items: start;
  gap: var(--sp-2);
}

.client__main > form {
  justify-self: stretch;
}

.client__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-2) var(--sp-3);
}

.client__name {
  font-size: var(--fs-base);
  font-weight: 650;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.client__id,
.client__uri {
  font-family: var(--font-code);
  font-size: var(--fs-sm);
  overflow-wrap: anywhere;
}

.client__id {
  color: var(--c-ink-soft);
}

.client__facts {
  display: grid;
  gap: var(--sp-2);
  margin: 0;
}

.client__fact dt {
  font-size: var(--fs-xs);
  font-weight: 600;
  color: var(--c-ink-soft);
}

.client__fact dd {
  margin: 0;
}

.client__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.client__list--chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-1);
}

/* An API key's scope chip. */
.client__scope {
  padding: 0 var(--sp-2);
  border: var(--edge) solid var(--c-hairline);
  border-radius: var(--radius-xs);
  background: var(--c-well);
  font-family: var(--font-code);
  font-size: var(--fs-xs);
  font-weight: 500;
  line-height: 1.7;
  overflow-wrap: anywhere;
}

.client__none,
.client__note {
  font-size: var(--fs-sm);
  color: var(--c-ink-soft);
}

/* Like Reset MFA's confirmation: an inset panel. */
.client__confirm {
  display: grid;
  gap: var(--sp-3);
  padding: var(--sp-4);
  border: var(--edge) solid var(--c-hairline);
  border-radius: var(--radius-md);
  background: var(--c-strip);
  animation: open var(--dur-base) var(--ease-out);
}

.client__confirm-text {
  max-width: 60ch;
  overflow-wrap: anywhere;
}

.client__keys {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-2);
}
</style>
