<script setup lang="ts">
import { nextTick, useTemplateRef } from "vue";
import { useRoute } from "vue-router";
import { isLoggedIn, isSessionChecked } from "@/scripts/authentication/authState";
import { useFormValidation } from "@/composables/useFormValidation";
import { useShortener } from "@/composables/useShortener";
import { Messages } from "@/constants/messages";
import { validateShortUrl, validateShortUrlWhileTyping } from "@/scripts/shorten/shortUrl";
import { displayLink } from "@/scripts/utility/text";
import BaseButton from "@/components/ui/BaseButton.vue";
import BaseInput from "@/components/ui/BaseInput.vue";
import StationBoard from "@/components/ui/StationBoard.vue";
import StatusMessage from "@/components/ui/StatusMessage.vue";
import TicketSlip from "@/components/ui/TicketSlip.vue";

withDefaults(defineProps<{ as?: "h1" | "h2" }>(), { as: "h2" });
/**
 * A new link was made (a 201), e.g. for a list to refresh. Not for the user's existing link to the
 * same URL, which the list has already, so a search typed there stays.
 */
const emit = defineEmits<{ created: [] }>();

const {
  originalUrl,
  shortenedCode,
  shortenedLink,
  isLoading,
  errorMessage,
  alreadyShortened,
  atCap,
  shorten,
  reset
} = useShortener();
// At the cap, the way out is deleting a link. On /shorten the list is already on the page.
const route = useRoute();

const form = useTemplateRef("form");
const {
  errors,
  isValid,
  leave,
  validate,
  reset: resetChecks
} = useFormValidation({
  url: {
    value: originalUrl,
    check: () => validateShortUrl(originalUrl.value),
    // What typing on can't fix (a pasted URL over the limit, a space) shows straight away.
    early: () => validateShortUrlWhileTyping(originalUrl.value)
  }
});

const submit = async () => {
  if (!(await validate(form.value))) return;
  if (!(await shorten())) {
    // The key was busy while it sent, which dropped focus: back to the field, so its error is heard.
    await nextTick();
    form.value?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
    return;
  }
  // The shortened URL is gone from the field; that's not a problem to show. Also when the answer
  // is the same link again, so the code didn't change.
  resetChecks();
  if (!alreadyShortened.value) emit("created");
};
</script>

<template>
  <StationBoard title="Shorten" :as="as">
    <!-- Home puts its tool switch here. -->
    <template v-if="$slots.aside" #aside><slot name="aside" /></template>
    <form v-if="isLoggedIn" ref="form" class="form" novalidate @submit.prevent="submit">
      <BaseInput
        v-model="originalUrl"
        label="URL"
        type="text"
        placeholder="https://fos.hu/"
        autocomplete="off"
        mono
        required
        :error="errors.url || errorMessage"
        @blur="leave('url')"
      >
        <template v-if="atCap && !errors.url && route.name !== 'shorten'" #error>
          {{ errorMessage }} <RouterLink to="/shorten#your-links">Go to your links</RouterLink>
        </template>
      </BaseInput>
      <BaseButton type="submit" block :loading="isLoading" :blocked="!isValid">
        {{ isLoading ? "Shortening" : "Shorten" }}
      </BaseButton>
    </form>

    <div v-else-if="isSessionChecked" class="gate">
      <StatusMessage tone="info">
        Sorry, currently only logged-in users can shorten links. This will change in the future.
      </StatusMessage>
      <div class="gate__actions">
        <BaseButton to="/register">Create a new account</BaseButton>
        <BaseButton to="/login" variant="secondary">Log in</BaseButton>
      </div>
    </div>

    <TicketSlip
      v-if="shortenedCode"
      :value="shortenedLink()"
      :display="displayLink(shortenedLink())"
      :note="alreadyShortened ? Messages.ShortUrl.alreadyShortened : undefined"
      @again="reset"
    />
    <!-- Out here, so it's in place before the slip prints with its note, and the note is read out. -->
    <p class="visually-hidden" role="status">
      {{ alreadyShortened ? Messages.ShortUrl.alreadyShortened : "" }}
    </p>
  </StationBoard>
</template>

<style scoped>
.form,
.gate {
  display: grid;
  gap: var(--sp-4);
}

.gate__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-3);
}

.gate__actions > * {
  flex: 1 1 11rem;
}
</style>
