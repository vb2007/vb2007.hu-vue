<script setup lang="ts">
import { computed, onMounted } from "vue";
import { Limits } from "@/constants/limits";
import { Messages } from "@/constants/messages";
import { useAdminOverview } from "@/composables/useAdminOverview";
import { formatBytes, formatExactBytes } from "@/scripts/utility/sizeUtil";
import BaseButton from "@/components/ui/BaseButton.vue";
import StationBoard from "@/components/ui/StationBoard.vue";
import StatusMessage from "@/components/ui/StatusMessage.vue";
import type { SizeEditorTexts } from "@/types/admin";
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
 * Each upload setting: its label, the smallest size the API takes for it and its editor's copy.
 * The API doesn't say whether a setting is the superuser's or its own default, so the editor's
 * reset key always works: a reset on the default changes nothing.
 */
const SETTINGS: {
  key: keyof AdminSettings;
  label: string;
  /** The smallest size the API takes, when it isn't the editor's 0. */
  minimum?: number;
  texts: SizeEditorTexts;
}[] = [
  {
    key: "defaultUploadQuotaBytes",
    label: "Default quota",
    texts: {
      form: "Set the default quota",
      field: "New default quota",
      unit: "Default quota unit",
      save: "Save default quota",
      reset: "Use API default quota",
      saved: (size) => `Default quota set to ${size}.`,
      resetDone: (size) => `Default quota is the API's again: ${size}.`
    }
  },
  {
    key: "maxFileSizeBytes",
    label: "Default file size limit",
    minimum: Limits.Upload.minMaxFileSizeBytes,
    texts: {
      form: "Set the default file size limit",
      field: "New default limit",
      unit: "Default limit unit",
      save: "Save default limit",
      reset: "Use API default limit",
      saved: (size) => `Default file size limit set to ${size}.`,
      resetDone: (size) => `Default file size limit is the API's again: ${size}.`
    }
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

          <!-- Kept through a failed reload, with the figures last known, so a save's line stays. -->
          <section v-if="stats" class="part" aria-labelledby="site-settings">
            <h3 id="site-settings" class="part__title">Upload settings</h3>
            <!-- Each setting's figure, exact, on its own ledger row, with its editor under it. -->
            <div v-for="{ key, label, minimum, texts } in SETTINGS" :key="key" class="setting">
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
                :texts="texts"
                :minimum="minimum"
                :save="(bytes) => saveSetting(key, bytes)"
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
  /* A long exact figure takes at most half the row and wraps (mid-number if it must, see
     `dd`), leaving the label its room. */
  grid-template-columns: minmax(0, 1fr) fit-content(50%);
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
  overflow-wrap: anywhere;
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
