<script setup lang="ts">
/**
 * Registers an OAuth client, or edits one the database holds (vb2007/vb2007.hu-api#650). The id is
 * set once, at creation. The hints mirror the API's checks; its refusal shows under the field it's
 * about when that's clear (a taken id), else above the keys. Removing scopes warns first: saving
 * strips them from every API key that holds them.
 */
import { computed, nextTick, onMounted, ref, useId, useTemplateRef } from "vue";
import { Endpoints } from "@/constants/endpoints";
import { HttpStatus } from "@/constants/http";
import { Limits } from "@/constants/limits";
import { Messages } from "@/constants/messages";
import { useFormValidation } from "@/composables/useFormValidation";
import { apiRequest } from "@/scripts/api/client";
import {
  oauthClientIdError,
  oauthClientNameError,
  redirectUrisError,
  removedAppScopes,
  scopesError,
  scopesOf,
  urisOf
} from "@/scripts/admin/oauthClients";
import type { AdminOauthClient, CreateOauthClientResponse } from "@/types/api/admin";
import BaseButton from "@/components/ui/BaseButton.vue";
import BaseCheckbox from "@/components/ui/BaseCheckbox.vue";
import BaseInput from "@/components/ui/BaseInput.vue";
import BaseTextarea from "@/components/ui/BaseTextarea.vue";
import StatusMessage from "@/components/ui/StatusMessage.vue";

/** The client to edit; without one, the form registers a new client. */
const props = defineProps<{ client?: AdminOauthClient }>();
const emit = defineEmits<{
  created: [data: CreateOauthClientResponse];
  saved: [client: AdminOauthClient];
  /** The API's 404 or 409: deleted elsewhere meanwhile, or not the database's to change. */
  changed: [message: string];
  cancel: [];
}>();

const id = ref(props.client?.id ?? "");
const name = ref(props.client?.name ?? "");
const redirectUris = ref(props.client?.redirectUris.join("\n") ?? "");
const scopes = ref(props.client?.scopes.join(" ") ?? "");
const accountStatus = ref(props.client?.accountStatus ?? false);
const busy = ref(false);
const error = ref("");
const form = useTemplateRef("form");
const accountStatusHintId = useId();
const removedId = useId();

const { errors, leave, validate, setError } = useFormValidation({
  // An edit can't change the id, so it has nothing to check.
  id: { value: id, check: () => (props.client ? "" : oauthClientIdError(id.value)) },
  name: { value: name, check: () => oauthClientNameError(name.value) },
  redirectUris: { value: redirectUris, check: () => redirectUrisError(redirectUris.value) },
  scopes: { value: scopes, check: () => scopesError(scopes.value) }
});

const removed = computed(() =>
  props.client ? removedAppScopes(props.client.id, props.client.scopes, scopesOf(scopes.value)) : []
);

onMounted(() => form.value?.querySelector<HTMLElement>("input")?.focus());

const fields = () => ({
  name: name.value.trim(),
  redirectUris: urisOf(redirectUris.value),
  scopes: scopesOf(scopes.value),
  accountStatus: accountStatus.value
});

const create = async () => {
  const result = await apiRequest(Endpoints.Admin.createOauthClient, {
    body: { id: id.value.trim(), ...fields() },
    failure: Messages.Admin.createOauthClientFailed,
    quietStatuses: [HttpStatus.BadRequest, HttpStatus.Conflict]
  });
  if (result.ok) return emit("created", result.data);
  if (result.status === HttpStatus.Conflict) setError("id", result.error);
  else error.value = result.error;
};

const save = async (client: AdminOauthClient) => {
  const result = await apiRequest(Endpoints.Admin.updateOauthClient, {
    params: { id: client.id },
    body: fields(),
    failure: Messages.Admin.updateOauthClientFailed,
    quietStatuses: [HttpStatus.BadRequest, HttpStatus.NotFound, HttpStatus.Conflict]
  });
  if (result.ok) return emit("saved", result.data.client);
  if (result.status === HttpStatus.NotFound || result.status === HttpStatus.Conflict) {
    return emit("changed", result.error);
  }
  error.value = result.error;
};

const submit = async () => {
  if (busy.value || !(await validate(form.value))) return;
  busy.value = true;
  error.value = "";
  await (props.client ? save(props.client) : create());
  busy.value = false;
  // The submit key was disabled while it worked, which dropped the focus.
  await nextTick();
  form.value?.querySelector<HTMLElement>("[aria-invalid='true'], [type='submit']")?.focus();
};

const cancel = () => {
  if (!busy.value) emit("cancel");
};
</script>

<template>
  <form ref="form" class="client-form" novalidate @submit.prevent="submit" @keydown.esc="cancel">
    <BaseInput
      v-if="!client"
      v-model="id"
      label="Client id"
      mono
      autocapitalize="off"
      autocomplete="off"
      :maxlength="Limits.OauthClient.nameMaxLength"
      :hint="Messages.Admin.oauthClientIdHint"
      :error="errors.id"
      required
      @blur="leave('id')"
    />
    <BaseInput
      v-model="name"
      label="Name"
      autocomplete="off"
      hint="What users see when they sign in to it, and beside its scopes on their API keys."
      :error="errors.name"
      required
      @blur="leave('name')"
    />
    <BaseTextarea
      v-model="redirectUris"
      label="Redirect URIs"
      mono
      :rows="3"
      :hint="Messages.Admin.oauthRedirectUrisHint"
      :error="errors.redirectUris"
      @blur="leave('redirectUris')"
    />
    <BaseTextarea
      v-model="scopes"
      label="Scopes"
      mono
      :rows="2"
      :hint="Messages.Admin.oauthScopesHint"
      :error="errors.scopes"
      @blur="leave('scopes')"
    />
    <div class="client-form__toggle">
      <BaseCheckbox
        v-model="accountStatus"
        label="Account status lookups"
        :describedby="accountStatusHintId"
      />
      <p :id="accountStatusHintId" class="client-form__hint">
        {{ Messages.Admin.oauthAccountStatusHint }}
      </p>
    </div>
    <StatusMessage v-if="removed.length" :id="removedId" tone="info">
      {{ Messages.Admin.oauthScopesRemoved(removed) }}
    </StatusMessage>
    <StatusMessage v-if="error" tone="error">{{ error }}</StatusMessage>
    <div class="client-form__actions">
      <BaseButton
        type="submit"
        size="sm"
        :loading="busy"
        :aria-describedby="removed.length ? removedId : undefined"
      >
        {{ client ? (busy ? "Saving" : "Save") : busy ? "Creating" : "Create client" }}
      </BaseButton>
      <BaseButton size="sm" variant="ghost" :disabled="busy" @click="cancel">Cancel</BaseButton>
    </div>
  </form>
</template>

<style scoped>
/* Like the account's API key form: an inset panel. */
.client-form {
  display: grid;
  gap: var(--sp-4);
  padding: var(--sp-4);
  border: var(--edge) solid var(--c-hairline);
  border-radius: var(--radius-md);
  background: var(--c-strip);
  animation: open var(--dur-base) var(--ease-out);
}

.client-form__toggle {
  display: grid;
  gap: var(--sp-1);
}

.client-form__hint {
  font-size: var(--fs-sm);
  color: var(--c-ink-soft);
  max-width: 60ch;
}

.client-form__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-2);
}
</style>
