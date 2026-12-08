<script setup lang="ts">
/**
 * One account for the superuser: who it is and how it logs in, what it owns, its upload storage
 * with the quota and file size limit editors, its API keys, and the Actions that can be taken on it.
 */
import { computed, useId, watch } from "vue";
import { AdminRoutes } from "@/constants/admin";
import { Limits } from "@/constants/limits";
import { useAdminUser } from "@/composables/useAdminUser";
import { formatDate, formatDateTime } from "@/scripts/utility/dateUtil";
import { formatBytes, formatExactBytes } from "@/scripts/utility/sizeUtil";
import BaseButton from "@/components/ui/BaseButton.vue";
import StationBoard from "@/components/ui/StationBoard.vue";
import StatusMessage from "@/components/ui/StatusMessage.vue";
import StatusPill from "@/components/ui/StatusPill.vue";
import type { SizeEditorTexts } from "@/types/admin";
import type { AdminUser } from "@/types/api/admin";
import AdminApiKeyList from "./AdminApiKeyList.vue";
import AdminDeleteUser from "./AdminDeleteUser.vue";
import AdminLogoutUser from "./AdminLogoutUser.vue";
import AdminQuotaEditor from "./AdminQuotaEditor.vue";
import AdminQuotaMeter from "./AdminQuotaMeter.vue";
import AdminRenameUser from "./AdminRenameUser.vue";
import AdminResetMfa from "./AdminResetMfa.vue";
import AdminRevokeApiKeys from "./AdminRevokeApiKeys.vue";
import AdminSizeEditor from "./AdminSizeEditor.vue";
import AdminUserAction from "./AdminUserAction.vue";
import AdminUserSuspension from "./AdminUserSuspension.vue";
import AdminUserTags from "./AdminUserTags.vue";

const props = defineProps<{ id: string }>();

const {
  user,
  isLoading,
  errorMessage,
  canRetry,
  load,
  applyUser,
  isSavingQuota,
  quotaError,
  setQuota,
  isSavingMaxFileSize,
  maxFileSizeError,
  setMaxFileSize
} = useAdminUser();
watch(() => props.id, load, { immediate: true });

const storageTitle = useId();

const maxFileSizeTexts = computed<SizeEditorTexts>(() => ({
  form: `Set ${user.value!.username}'s file size limit`,
  field: "New file size limit",
  unit: "File size limit unit",
  save: "Save file size limit",
  reset: "Use default limit",
  saved: (size) => `File size limit set to ${size}.`,
  resetDone: (size) => `Back on the default file size limit, ${size}.`
}));
const apiKeysTitle = useId();
const actionsTitle = useId();

/** Suspending and lifting it both delete the account's API keys, which the answer doesn't list. */
const applySuspension = (updated: AdminUser) => applyUser({ ...updated, apiKeys: [] });

const plural = (count: number, one: string, many: string) =>
  `${count.toLocaleString()} ${count === 1 ? one : many}`;

const content = computed(() => {
  const { pastes, shortUrls, uploads } = user.value!.counts;
  return [
    plural(pastes, "paste", "pastes"),
    plural(shortUrls, "short link", "short links"),
    plural(uploads, "upload", "uploads")
  ].join(" · ");
});

const password = computed(() => {
  if (user.value!.hasPassword) return "Set";
  return user.value!.githubLogin ? "None: logs in with GitHub only" : "None";
});

/**
 * The methods that are on, then the recovery codes left (while a method is on or codes remain, so
 * none left reads "0") and the passkeys (while there are any).
 */
const mfa = computed(() => {
  const { email, totp, passkeys, recoveryCodesLeft } = user.value!.mfa;
  const methods =
    email && totp
      ? "E-mail and authenticator app"
      : email
        ? "E-mail"
        : totp
          ? "Authenticator app"
          : "";
  const extras = [
    (email || totp || recoveryCodesLeft > 0) &&
      plural(recoveryCodesLeft, "recovery code left", "recovery codes left"),
    passkeys > 0 && plural(passkeys, "passkey", "passkeys")
  ].filter(Boolean);
  return { methods, extras };
});
</script>

<template>
  <StationBoard :title="user?.username ?? 'Account'" as="h1">
    <p v-if="isLoading" class="note">Loading the account…</p>

    <div v-else-if="errorMessage" class="failed">
      <StatusMessage tone="error">{{ errorMessage }}</StatusMessage>
      <BaseButton v-if="canRetry" size="sm" variant="secondary" @click="load(id)">
        Try again
      </BaseButton>
    </div>

    <div v-else-if="user" class="sheet">
      <div class="summary">
        <p class="note">
          Joined <time :datetime="user.createdAt">{{ formatDate(user.createdAt) }}</time>
        </p>
        <AdminUserTags :user="user" />
      </div>

      <dl class="facts">
        <div class="fact">
          <dt>Username</dt>
          <dd>{{ user.username }}</dd>
        </div>
        <!-- Unlike the Account board's, the badge stays while a change waits: the new address has a
             row of its own, so it can't be read as being about that one. -->
        <div class="fact">
          <dt>E-mail</dt>
          <dd>
            {{ user.email }}
            <StatusPill v-if="user.emailVerified" class="badge" tone="ok" icon="check">
              Confirmed
            </StatusPill>
            <span v-else class="fact__soft">(not confirmed)</span>
          </dd>
        </div>
        <div v-if="user.pendingEmail" class="fact">
          <dt>Changing to</dt>
          <dd>
            {{ user.pendingEmail }}
            <span class="fact__soft">(waiting for its code)</span>
          </dd>
        </div>
        <div class="fact">
          <dt>Password</dt>
          <dd>{{ password }}</dd>
        </div>
        <div class="fact">
          <dt>GitHub</dt>
          <dd>
            <template v-if="user.githubLogin">@{{ user.githubLogin }}</template>
            <span v-else class="fact__soft">Not linked</span>
          </dd>
        </div>
        <div class="fact">
          <dt>MFA</dt>
          <dd class="fact__figures">
            <template v-if="mfa.methods">{{ mfa.methods }}</template>
            <span v-else class="fact__soft">Off</span>
            <template v-for="extra in mfa.extras" :key="extra"> · {{ extra }}</template>
          </dd>
        </div>
        <div v-if="user.suspendedAt" class="fact fact--suspended">
          <dt>Suspended</dt>
          <dd>
            Since <time :datetime="user.suspendedAt">{{ formatDateTime(user.suspendedAt) }}</time>:
            they can't log in.
          </dd>
        </div>
        <div class="fact">
          <dt>Owns</dt>
          <dd class="fact__figures">{{ content }}</dd>
        </div>
        <div class="fact">
          <dt>ID</dt>
          <dd>
            <code class="fact__id">{{ user.id }}</code>
          </dd>
        </div>
      </dl>

      <section class="part" :aria-labelledby="storageTitle">
        <h2 :id="storageTitle" class="part__title">Upload storage</h2>
        <div class="storage">
          <div class="storage__usage">
            <AdminQuotaMeter :user="user" />
            <p class="note note--plain">
              {{ user.uploads.usedBytes.toLocaleString() }} bytes used, on
              {{ user.uploads.hasCustomQuota ? "a custom quota" : "the default quota" }}.
              <template v-if="user.uploads.usedBytes > user.uploads.quotaBytes">
                <strong class="over"
                  >Over by
                  {{ formatBytes(user.uploads.usedBytes - user.uploads.quotaBytes) }}.</strong
                >
              </template>
            </p>
          </div>
          <div class="storage__editor">
            <StatusMessage v-if="quotaError" tone="error">{{ quotaError }}</StatusMessage>
            <AdminQuotaEditor :user="user" :saving="isSavingQuota" :set-quota="setQuota" />
          </div>
        </div>
        <div class="storage">
          <div class="storage__usage">
            <p class="limit">
              <span class="limit__figure">{{
                formatExactBytes(user.uploads.maxFileSizeBytes)
              }}</span>
              per file
            </p>
            <p class="note note--plain">
              The largest file {{ user.username }} can upload, on
              {{ user.uploads.hasCustomMaxFileSize ? "a custom limit" : "the default limit" }}.
            </p>
          </div>
          <div class="storage__editor">
            <StatusMessage v-if="maxFileSizeError" tone="error">{{
              maxFileSizeError
            }}</StatusMessage>
            <AdminSizeEditor
              :bytes="user.uploads.maxFileSizeBytes"
              :is-custom="user.uploads.hasCustomMaxFileSize"
              :saving="isSavingMaxFileSize"
              :texts="maxFileSizeTexts"
              :minimum="Limits.Upload.minMaxFileSizeBytes"
              :save="(bytes) => setMaxFileSize(user!.id, bytes)"
            />
          </div>
        </div>
      </section>

      <section class="part" :aria-labelledby="apiKeysTitle">
        <h2 :id="apiKeysTitle" class="part__title">API keys</h2>
        <AdminApiKeyList :keys="user.apiKeys" :username="user.username" />
      </section>

      <!--
        One AdminUserAction per thing the admin can do to the account, each with its key and any
        form it opens in place (#panel), in this order: Uploads, Rename, Log out everywhere,
        Revoke API keys (right under the logout it pairs with), Reset MFA, Suspend, then
        Delete account last.
      -->
      <section class="part" :aria-labelledby="actionsTitle">
        <h2 :id="actionsTitle" class="part__title">Actions</h2>
        <div class="actions">
          <AdminUserAction title="Uploads" icon="upload">
            <template v-if="user.counts.uploads">
              Open, rename, make private or delete {{ user.username }}'s
              {{ plural(user.counts.uploads, "upload", "uploads") }}.
            </template>
            <template v-else>{{ user.username }} has no uploads.</template>
            <template #key>
              <!-- The name goes along, so the uploads page can say whose they are before they load. -->
              <BaseButton
                size="sm"
                variant="secondary"
                :to="{
                  name: AdminRoutes.userUploads,
                  params: { id: user.id },
                  state: { uploadsOwner: user.username }
                }"
              >
                Browse uploads
              </BaseButton>
            </template>
          </AdminUserAction>
          <AdminRenameUser :user="user" @updated="applyUser" />
          <AdminLogoutUser :user="user" />
          <AdminRevokeApiKeys :user="user" @updated="applyUser" />
          <AdminResetMfa :user="user" @updated="applyUser" />
          <AdminUserSuspension :user="user" @updated="applySuspension" />
          <AdminDeleteUser :user="user" />
        </div>
      </section>
    </div>
  </StationBoard>
</template>

<style scoped>
.note {
  color: var(--c-ink-soft);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.note--plain {
  font-size: var(--fs-sm);
  font-weight: 400;
}

.over {
  color: var(--c-ink);
  font-weight: 600;
}

/* Lays out by the board's width, not the viewport's. */
.failed {
  display: grid;
  justify-items: start;
  gap: var(--sp-4);
}

.sheet {
  display: grid;
  gap: var(--sp-6);
  container-type: inline-size;
}

.summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-2) var(--sp-4);
  margin-bottom: calc(-1 * var(--sp-3));
}

/* A ledger: soft labels and ink values on hairline dividers, labels beside the values once there's room. */
.facts {
  display: grid;
  margin: 0;
  border-top: var(--edge) solid var(--c-hairline);
}

.fact {
  display: grid;
  gap: var(--sp-1);
  padding: var(--sp-3) 0;
  border-bottom: var(--edge) solid var(--c-hairline);
}

.fact dt {
  font-size: var(--fs-sm);
  font-weight: 600;
  color: var(--c-ink-soft);
}

.fact dd {
  margin: 0;
  min-width: 0;
  font-weight: 500;
  overflow-wrap: anywhere;
}

/* Notes and the badge follow the value on its line, and move to the next one whole. */
.fact__soft {
  display: inline-block;
  color: var(--c-ink-soft);
  font-weight: 400;
}

.fact__figures {
  font-variant-numeric: tabular-nums;
}

.fact__id {
  font-family: var(--font-code);
  font-size: var(--fs-sm);
  overflow-wrap: anywhere;
}

.fact--suspended dd {
  color: var(--c-danger);
  font-weight: 600;
}

@container (min-width: 30rem) {
  .fact {
    grid-template-columns: 8rem minmax(0, 1fr);
    align-items: baseline;
    gap: var(--sp-4);
  }
}

.part {
  display: grid;
  gap: var(--sp-3);
}

.part__title {
  font-size: var(--fs-md);
  line-height: 1.1;
}

.storage,
.storage__usage,
.storage__editor {
  display: grid;
  align-content: start;
  gap: var(--sp-4);
}

.storage__usage {
  gap: var(--sp-2);
}

/* The file size limit under the quota, a hairline between them. */
.storage + .storage {
  padding-top: var(--sp-4);
  border-top: var(--edge) solid var(--c-hairline);
}

/* Set like the quota meter's figure. */
.limit {
  font-size: var(--fs-sm);
  font-weight: 500;
  color: var(--c-ink-soft);
  font-variant-numeric: tabular-nums;
}

.limit__figure {
  color: var(--c-ink);
  font-weight: 650;
}

@container (min-width: 40rem) {
  .storage {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: var(--sp-6);
  }
}

.actions {
  display: grid;
  border-top: var(--edge) solid var(--c-hairline);
}
</style>
