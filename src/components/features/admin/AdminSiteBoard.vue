<script setup lang="ts">
import { computed, onMounted } from "vue";
import { Limits } from "@/constants/limits";
import { Messages } from "@/constants/messages";
import { useAdminOverview } from "@/composables/useAdminOverview";
import { formatBytes, formatExactBytes } from "@/scripts/utility/sizeUtil";
import BaseButton from "@/components/ui/BaseButton.vue";
import StationBoard from "@/components/ui/StationBoard.vue";
import StatusMessage from "@/components/ui/StatusMessage.vue";
import type { AdminSettings } from "@/types/api/admin";
import AdminSizeEditor from "./AdminSizeEditor.vue";
import MailBudgetMeter from "./MailBudgetMeter.vue";

const {
  stats,
  statsError,
  mailBudget,
  mailBudgetError,
  isLoading,
  load,
  savingSetting,
  settingError,
  saveSetting
} = useAdminOverview();
onMounted(load);

/** The ledger's rows: a label, its figure, and what the figure counts when the label alone doesn't say. */
const totals = computed(() => {
  const site = stats.value!;
  return [
    { label: "Users", figure: site.users.toLocaleString() },
    { label: "Pastes", figure: site.pastes.toLocaleString() },
    { label: "Short links", figure: site.shortUrls.toLocaleString() },
    {
      label: "Uploads",
      figure: site.uploads.total.toLocaleString(),
      about: `${site.uploads.public.toLocaleString()} public, ${site.uploads.private.toLocaleString()} private`
    },
    {
      label: "Stored",
      figure: formatBytes(site.uploads.storedBytes),
      about: "All uploads together"
    },
    {
      label: "Sign-ups waiting",
      figure: site.pendingRegistrations.toLocaleString(),
      about: "For their e-mail code"
    }
  ];
});

/**
 * The API doesn't say whether a setting is the superuser's or its own default, so the reset key
 * always works (a reset on the default changes nothing) and its line names the size it lands on.
 */
const backOnDefault = (size: string) => `Back on the API's own default, ${size}.`;

/**
 * Each upload setting: its label, the smallest size the API takes for it, and its editor's noun
 * and reset key, named apart from the other editor's.
 */
const SETTINGS: {
  key: keyof AdminSettings;
  label: string;
  /** The smallest size the API takes, when it isn't the editor's 0. */
  minimum?: number;
  noun: string;
  reset: string;
}[] = [
  {
    key: "defaultUploadQuotaBytes",
    label: "Default quota",
    noun: "default quota",
    reset: "Reset default quota"
  },
  {
    key: "maxFileSizeBytes",
    label: "Default per-file limit",
    minimum: Limits.Upload.minMaxFileSizeBytes,
    noun: "default per-file limit",
    reset: "Reset default per-file limit"
  }
];
</script>

<template>
  <StationBoard title="Site">
    <template #aside>
      <BaseButton size="sm" variant="secondary" :loading="isLoading" @click="load">
        {{ isLoading ? "Refreshing" : "Refresh" }}
      </BaseButton>
    </template>
    <div class="site">
      <div class="site__parts">
        <!-- Today's mail comes first: it's the one figure that moves during the day. -->
        <section class="part" aria-labelledby="site-mail">
          <h3 id="site-mail" class="part__title">Mail today</h3>
          <StatusMessage v-if="mailBudgetError" tone="error">{{ mailBudgetError }}</StatusMessage>
          <p v-else-if="!mailBudget" class="part__note">{{ Messages.Admin.mailBudgetLoading }}</p>
          <MailBudgetMeter v-if="mailBudget && !mailBudgetError" :budget="mailBudget" />
        </section>

        <div class="site__ledgers">
          <section class="part" aria-labelledby="site-totals">
            <h3 id="site-totals" class="part__title">Totals</h3>
            <StatusMessage v-if="statsError" tone="error">{{ statsError }}</StatusMessage>
            <p v-else-if="!stats" class="part__note">{{ Messages.Admin.statsLoading }}</p>
            <dl v-if="stats && !statsError" class="ledger">
              <div v-for="row in totals" :key="row.label" class="ledger__row">
                <dt>
                  {{ row.label }}
                  <span v-if="row.about" class="ledger__about">{{ row.about }}</span>
                </dt>
                <dd>{{ row.figure }}</dd>
              </div>
            </dl>
          </section>

          <section v-if="stats && !statsError" class="part" aria-labelledby="site-settings">
            <h3 id="site-settings" class="part__title">Upload settings</h3>
            <!-- Each setting's figure, exact, on its own ledger row, with its editor under it. -->
            <div
              v-for="{ key, label, minimum, noun, reset } in SETTINGS"
              :key="key"
              class="setting"
            >
              <dl class="ledger">
                <div class="ledger__row">
                  <dt>
                    {{ label }}
                    <span class="ledger__about">For users without their own</span>
                  </dt>
                  <dd>{{ formatExactBytes(stats.settings[key]) }}</dd>
                </div>
              </dl>
              <StatusMessage v-if="settingError[key]" tone="error">{{
                settingError[key]
              }}</StatusMessage>
              <AdminSizeEditor
                :bytes="stats.settings[key]"
                :is-custom="true"
                :saving="savingSetting[key]"
                :noun="noun"
                :minimum="minimum"
                :save="(bytes) => saveSetting(key, bytes)"
                :reset-label="reset"
                :reset-done="backOnDefault"
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  </StationBoard>
</template>

<style scoped>
.site {
  container-type: inline-size;
}

.site__parts {
  display: grid;
  gap: var(--sp-7);
}

.part {
  display: grid;
  align-content: start;
  gap: var(--sp-4);
}

/* Like the Account Board's section headings. */
.part__title {
  font-size: var(--fs-md);
  line-height: 1.1;
}

.site__ledgers {
  display: grid;
  align-content: start;
  gap: var(--sp-6);
}

/* A setting's ledger row, then its editor; a little more room before the next setting. */
.setting {
  display: grid;
  gap: var(--sp-3);
}

.setting + .setting {
  padding-top: var(--sp-2);
}

.part__note {
  color: var(--c-ink-soft);
  font-weight: 600;
}

/* Label left, figure right, on hairline dividers: read down like a spec sheet. */
.ledger {
  display: grid;
  margin: 0;
  border-top: var(--edge) solid var(--c-hairline);
}

.ledger__row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: baseline;
  gap: var(--sp-3);
  padding: var(--sp-2) 0;
  border-bottom: var(--edge) solid var(--c-hairline);
}

.ledger dt {
  display: grid;
  font-weight: 600;
}

.ledger__about {
  font-size: var(--fs-sm);
  font-weight: 500;
  color: var(--c-ink-soft);
}

.ledger dd {
  margin: 0;
  font-family: var(--font-code);
  font-size: var(--fs-base);
  font-weight: 600;
  line-height: 1.2;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

@container (min-width: 44rem) {
  .site__parts {
    grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
    gap: var(--sp-7);
  }
}
</style>
