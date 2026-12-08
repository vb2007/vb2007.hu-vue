import { ref } from "vue";
import { Endpoints } from "@/constants/endpoints";
import { Messages } from "@/constants/messages";
import { apiRequest } from "@/scripts/api/client";
import { useLatestRequest } from "@/composables/useLatestRequest";
import type { AdminSettings, AdminStatsResponse, MailBudgetResponse } from "@/types/api/admin";

/**
 * The admin overview's figures: the site's totals and today's mail, each loaded and failing on its
 * own. Loading again keeps what's shown until each answer replaces it, and aborts a load still
 * in flight, as leaving the page does.
 */
export const useAdminOverview = () => {
  const stats = ref<AdminStatsResponse | null>(null);
  const statsError = ref("");
  const mailBudget = ref<MailBudgetResponse | null>(null);
  const mailBudgetError = ref("");
  const isLoading = ref(false);
  const latest = useLatestRequest();

  const loadStats = async (signal: AbortSignal) => {
    const result = await apiRequest(Endpoints.Admin.stats, {
      failure: Messages.Admin.statsFailed,
      signal
    });
    if (signal.aborted) return;
    if (result.ok) stats.value = result.data;
    statsError.value = result.ok ? "" : result.error;
  };

  const loadMailBudget = async (signal: AbortSignal) => {
    const result = await apiRequest(Endpoints.Admin.mailBudget, {
      failure: Messages.Admin.mailBudgetFailed,
      signal
    });
    if (signal.aborted) return;
    if (result.ok) mailBudget.value = result.data;
    mailBudgetError.value = result.ok ? "" : result.error;
  };

  const load = async () => {
    const signal = latest.next();
    isLoading.value = true;
    await Promise.all([loadStats(signal), loadMailBudget(signal)]);
    if (!signal.aborted) isLoading.value = false;
  };

  const savingSetting = ref<Record<keyof AdminSettings, boolean>>({
    defaultUploadQuotaBytes: false,
    maxFileSizeBytes: false
  });
  const settingError = ref<Record<keyof AdminSettings, string>>({
    defaultUploadQuotaBytes: "",
    maxFileSizeBytes: ""
  });

  /**
   * Sets one upload setting in bytes, or `null` for the API's own default, sending only that key.
   * The answer's value for that key shows at once (another save's answer may come later with an
   * older one for the other key), and the figures load again without being waited for. Returns
   * whether it worked.
   */
  const saveSetting = async (key: keyof AdminSettings, bytes: number | null) => {
    savingSetting.value[key] = true;
    settingError.value[key] = "";

    const result = await apiRequest(Endpoints.Admin.updateSettings, {
      body: { [key]: bytes },
      failure: Messages.Admin.settingFailed
    });

    savingSetting.value[key] = false;
    if (!result.ok) {
      settingError.value[key] = result.error;
      return false;
    }
    if (stats.value) stats.value.settings[key] = result.data.settings[key];
    void load();
    return true;
  };

  return {
    stats,
    statsError,
    mailBudget,
    mailBudgetError,
    isLoading,
    load,
    savingSetting,
    settingError,
    saveSetting
  };
};
