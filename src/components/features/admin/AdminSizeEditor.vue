<script setup lang="ts">
/**
 * Sets a size in bytes (a quota, a file size limit), or puts it back on the default; says so once
 * it's saved. It opens on the size in force, read exactly (`sizeParts`), so saving another field
 * or opening it never rewrites a size that isn't a round number of a unit.
 */
import { computed, ref, useTemplateRef, watch } from "vue";
import { sizeBytesFrom } from "@/scripts/admin/adminUser";
import { useFormValidation } from "@/composables/useFormValidation";
import { formatExactBytes, SIZE_UNITS, sizeParts, type SizeUnit } from "@/scripts/utility/sizeUtil";
import type { SizeEditorTexts } from "@/types/admin";
import BaseButton from "@/components/ui/BaseButton.vue";
import BaseInput from "@/components/ui/BaseInput.vue";
import BaseSelect from "@/components/ui/BaseSelect.vue";
import StatusMessage from "@/components/ui/StatusMessage.vue";

const props = withDefaults(
  defineProps<{
    /** The size in force, in bytes: the editor starts from it and follows it after each save. */
    bytes: number;
    /** Whether `bytes` is set here rather than the default; its reset key waits for it. */
    isCustom: boolean;
    saving: boolean;
    /** Its copy, whole strings the caller builds (e.g. `AdminQuotaEditor`'s). */
    texts: SizeEditorTexts;
    /** Saves a size in bytes, or `null` for the default. Resolves to whether it worked. */
    save: (bytes: number | null) => Promise<boolean>;
    /** The smallest size it takes, in bytes. */
    minimum?: number;
    /** A note read out with the field for a new size, e.g. a warning; `undefined` for none. */
    hint?: (bytes: number) => string | undefined;
  }>(),
  { minimum: 0, hint: undefined }
);

const UNIT_OPTIONS = (Object.keys(SIZE_UNITS) as SizeUnit[]).map((unit) => ({
  value: unit,
  label: unit
}));

const amount = ref("");
const unit = ref<SizeUnit>("GB");
const saved = ref("");
const form = useTemplateRef("form");
const { errors, isValid, leave, validate, reset } = useFormValidation({
  amount: { value: amount, check: () => draft.value.error }
});
const resetDraft = () => {
  ({ amount: amount.value, unit: unit.value } = sizeParts(props.bytes));
  reset();
};
watch(() => props.bytes, resetDraft, { immediate: true });

const draft = computed(() => sizeBytesFrom(amount.value, unit.value, props.minimum));
const isUnchanged = computed(() => draft.value.bytes === props.bytes);
const hintText = computed(() =>
  !isUnchanged.value && draft.value.bytes !== null ? props.hint?.(draft.value.bytes) : undefined
);

const submit = async () => {
  saved.value = "";
  if (!(await validate(form.value)) || isUnchanged.value) return;
  const bytes = draft.value.bytes!;
  if (await props.save(bytes)) {
    saved.value = props.texts.saved(formatExactBytes(bytes));
  }
};

const useDefault = async () => {
  saved.value = "";
  if (await props.save(null)) {
    // A reset that leaves the size as it was doesn't fire the `bytes` watcher: drop the draft here.
    resetDraft();
    saved.value = props.texts.resetDone(formatExactBytes(props.bytes));
  }
};
</script>

<template>
  <div class="size">
    <form
      ref="form"
      class="size__form"
      :aria-label="texts.form"
      novalidate
      @submit.prevent="submit"
    >
      <div class="size__fields">
        <BaseInput
          v-model="amount"
          :label="texts.field"
          inputmode="decimal"
          :hint="hintText"
          :error="errors.amount"
          @update:model-value="saved = ''"
          @blur="leave('amount')"
        />
        <BaseSelect
          v-model="unit"
          label="Unit"
          :accessible-name="texts.unit"
          :options="UNIT_OPTIONS"
        />
      </div>
      <div class="size__actions">
        <BaseButton
          type="submit"
          size="sm"
          :loading="saving"
          :disabled="isUnchanged"
          :blocked="!isValid"
        >
          {{ saving ? "Saving" : texts.save }}
        </BaseButton>
        <BaseButton
          size="sm"
          variant="secondary"
          :disabled="!isCustom || saving"
          @click="useDefault"
        >
          {{ texts.reset }}
        </BaseButton>
      </div>
    </form>

    <StatusMessage v-if="saved" tone="success">{{ saved }}</StatusMessage>
  </div>
</template>

<style scoped>
.size,
.size__form {
  display: grid;
  align-content: start;
  gap: var(--sp-3);
}

.size__fields {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(5.5rem, 7rem);
  align-items: start;
  gap: var(--sp-3);
}

.size__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-2);
}
</style>
