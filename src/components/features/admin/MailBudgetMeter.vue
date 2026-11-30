<script setup lang="ts">
import { computed, useTemplateRef } from "vue";
import { useRemWidth } from "@/composables/useRemWidth";
import { Messages } from "@/constants/messages";
import { mailLine, type MailStopKind } from "@/scripts/admin/mailBudget";
import { formatTime } from "@/scripts/utility/dateUtil";
import type { MailBudgetResponse } from "@/types/api/admin";
import StatusMessage from "@/components/ui/StatusMessage.vue";

const props = defineProps<{ budget: MailBudgetResponse }>();

/** What each stop means, as the API's mail helper does it. */
const STOP_LABELS: Record<MailStopKind, string> = {
  registration: "Sign-up codes stop",
  passwordReset: "Password reset codes stop",
  warning: "The API logs a warning",
  limit: "All mail stops"
};

// In rem, like the ring sizes mailLine spaces them by (they're the CSS's below).
const railWidth = useRemWidth(useTemplateRef("rail"));
const line = computed(() => mailLine(props.budget, railWidth.value));
/** Mails until the next kind of code stops, on the scale's left until both have. */
const untilNext = computed(() => {
  const { untilRegistrationStops, untilPasswordResetStops } = line.value;
  if (untilRegistrationStops !== null) {
    // On a small limit both kinds stop at the same count.
    const codes =
      untilPasswordResetStops === untilRegistrationStops
        ? "sign-up and password reset codes"
        : "sign-up codes";
    return `${untilRegistrationStops.toLocaleString()} until ${codes} stop`;
  }
  if (untilPasswordResetStops !== null) {
    return `${untilPasswordResetStops.toLocaleString()} until password reset codes stop`;
  }
  return "";
});
const sent = computed(() => props.budget.sentToday.toLocaleString());
const limit = computed(() => props.budget.dailyLimit.toLocaleString());
const resetsAt = computed(() => formatTime(props.budget.resetsAt));
</script>

<template>
  <div class="mail" :class="{ 'mail--full': line.isFull }">
    <p class="mail__figure">
      <span class="mail__sent">{{ sent }}</span>{{ " "
      }}<span class="mail__of">of {{ limit }} sent</span>
    </p>

    <!-- Departure ring at 0, the run to today's count, a ring at each stop on the way, the terminus at the limit. -->
    <div
      class="mail__line"
      role="meter"
      aria-label="Mail sent today"
      aria-valuemin="0"
      :aria-valuemax="budget.dailyLimit"
      :aria-valuenow="Math.min(budget.sentToday, budget.dailyLimit)"
      :aria-valuetext="`${sent} of ${limit} sent`"
      :style="{ '--share': line.share }"
      :class="{ 'mail__line--some': budget.sentToday > 0 }"
    >
      <span class="mail__end mail__end--from" aria-hidden="true" />
      <span ref="rail" class="mail__rail" aria-hidden="true">
        <span class="mail__run" />
        <span
          v-for="mark in line.marks"
          :key="mark.share"
          class="mail__mark"
          :class="{ 'mail__mark--reached': mark.reached }"
          :style="{ '--mark': mark.share }"
        />
        <span v-if="!line.isFull" class="mail__here" />
      </span>
      <span class="mail__end mail__end--to" aria-hidden="true" />
    </div>
    <p class="mail__scale">
      <span>{{ untilNext }}</span>
      <span>{{ line.left.toLocaleString() }} left</span>
    </p>

    <ul class="stops" aria-label="Stops on today's mail">
      <li
        v-for="stop in line.stops"
        :key="stop.kind"
        class="stops__row"
        :class="[`stops__row--${stop.kind}`, { 'stops__row--reached': stop.reached }]"
      >
        <span class="stops__ring" aria-hidden="true" />
        <span class="stops__count">{{ stop.at.toLocaleString() }}</span>{{ " "
        }}<span class="stops__what">{{ STOP_LABELS[stop.kind] }}</span
        ><template v-if="stop.reached"
          >{{ " " }}<span class="stops__reached">Reached</span></template
        >
      </li>
    </ul>

    <StatusMessage v-if="line.isFull" tone="error">
      {{ Messages.Admin.mailLimitReached(resetsAt) }}
    </StatusMessage>
    <StatusMessage v-else-if="line.passwordResetStopped" tone="info">
      {{ Messages.Admin.passwordResetMailStopped(budget.dailyLimit) }}
    </StatusMessage>
    <StatusMessage v-else-if="line.registrationStopped" tone="info">
      {{ Messages.Admin.registrationMailStopped(budget.passwordResetStopsAt, budget.dailyLimit) }}
    </StatusMessage>

    <p class="mail__note">
      Counted by the API since midnight UTC or its last restart, whichever is later. It starts again
      from 0 at midnight UTC, <time :datetime="budget.resetsAt">{{ resetsAt }}</time> your time.
      Mail sent before a restart isn't counted, so the mail provider's own count can be higher.
    </p>
  </div>
</template>

<style scoped>
.mail {
  display: grid;
  gap: var(--sp-4);
}

.mail__figure {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--sp-1) var(--sp-2);
}

.mail__sent {
  font-size: var(--fs-lg);
  font-stretch: var(--wdth-display);
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.mail__of {
  color: var(--c-ink-soft);
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

/* The storage meter's segments, with a tick at each stop the API counts to on the way. */
.mail__line {
  --at: calc(var(--share) * 100%);
  --segments: repeating-linear-gradient(
    90deg,
    #000 0 calc(100% / 40 - 2px),
    transparent calc(100% / 40 - 2px) calc(100% / 40)
  );

  display: block;
  padding: var(--sp-1) 0;
}

/* True to scale, except that any mail at all shows a few pixels of green. */
.mail__line--some {
  --at: max(0.25rem, calc(var(--share) * 100%));
}

.mail__end {
  display: none;
}

.mail__rail {
  position: relative;
  display: block;
  height: 0.75rem;
}

.mail__run {
  position: absolute;
  inset: 0;
  background: var(--c-signal);
  mask-image: var(--segments);
  /* Lit as far as today's count: cut, not scaled, so the segments stay on the bar's grid. */
  clip-path: inset(0 calc(100% - var(--at)) 0 0);
  transition: clip-path var(--dur-slow) var(--ease-out);
}

.mail__rail::before {
  content: "";
  position: absolute;
  inset: 0;
  background: color-mix(in oklch, var(--c-ink) 14%, var(--c-well));
  mask-image: var(--segments);
}

/* A tick standing over the bar at each stop; mailBudget.ts keeps two from landing on each other. */
.mail__mark {
  position: absolute;
  top: -0.25rem;
  bottom: -0.25rem;
  left: calc(var(--mark) * 100%);
  width: 2px;
  margin-left: -1px;
  border-radius: 1px;
  background: var(--c-ink-soft);
}

.mail__mark--reached {
  background: var(--c-ink);
}

.mail__here {
  display: none;
}

/* At the limit every segment is lit, in red. */
.mail--full .mail__run {
  background: var(--c-danger);
  clip-path: none;
}

.mail--full .mail__mark {
  background: var(--c-danger);
}

.mail__scale {
  display: flex;
  justify-content: space-between;
  gap: var(--sp-3);
  margin-top: calc(-1 * var(--sp-2));
  font-family: var(--font-code);
  font-size: var(--fs-xs);
  font-weight: 500;
  color: var(--c-ink-soft);
  font-variant-numeric: tabular-nums;
}

/* On a narrow rail the stop's side wraps, never "38 left". */
.mail__scale span:last-child {
  flex: none;
}

/* The stops in words: the line's text equivalent, in the order they come along it. */
.stops {
  display: grid;
  /* One set of columns for every row, so the counts line up whatever their width. */
  grid-template-columns: 1.375rem auto minmax(0, 1fr) auto;
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: var(--edge) solid var(--c-hairline);
}

.stops__row {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: subgrid;
  align-items: center;
  gap: var(--sp-3);
  padding: var(--sp-2) 0;
  border-bottom: var(--edge) solid var(--c-hairline);
  font-size: var(--fs-sm);
}

.stops__ring {
  justify-self: center;
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 50%;
  box-shadow: inset 0 0 0 1.5px var(--c-ink-soft);
}

.stops__row--reached .stops__ring {
  background: var(--c-signal);
  box-shadow: none;
}

.mail--full .stops__row--reached .stops__ring {
  background: var(--c-danger);
}

.stops__count {
  font-family: var(--font-code);
  font-size: var(--fs-sm);
  font-weight: 600;
  line-height: 1;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.stops__what {
  font-weight: 600;
}

.stops__reached {
  font-weight: 500;
  color: var(--c-ink-soft);
}

.mail__note {
  font-size: var(--fs-sm);
  color: var(--c-ink-soft);
}
</style>
