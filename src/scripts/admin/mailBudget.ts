import type { MailBudgetResponse } from "@/types/api/admin";

/**
 * What happens at a stop on the day's mail meter: sign-up codes stop, password reset codes stop, a
 * warning is logged, or all mail stops.
 */
export type MailStopKind = "registration" | "passwordReset" | "warning" | "limit";

export interface MailStop {
  kind: MailStopKind;
  /** The count it's at. */
  at: number;
  /** Today's count is at it or past it. */
  reached: boolean;
}

export interface MailLine {
  /** How far along the meter today's count is, from 0 to 1. */
  share: number;
  /** Nothing more goes out today. */
  isFull: boolean;
  /** Sign-up codes are refused, while mail to existing accounts still goes out. */
  registrationStopped: boolean;
  /** Password reset codes are refused too, while e-mail change codes and notices still go out. */
  passwordResetStopped: boolean;
  /** Mails that can still go out today. */
  left: number;
  /** Mails until sign-up codes stop, or `null` once they have. */
  untilRegistrationStops: number | null;
  /** Mails until password reset codes stop, or `null` once they have. */
  untilPasswordResetStops: number | null;
  /** Every stop, in the order they come along the meter, the limit last. */
  stops: MailStop[];
  /** The ticks on the meter between its ends, one per count even when two stops share it. */
  marks: { share: number; reached: boolean }[];
}

/** Stops on the same count are listed in this order. */
const ORDER: MailStopKind[] = ["registration", "passwordReset", "warning", "limit"];

const until = (count: number, sentToday: number): number | null =>
  sentToday < count ? count - sentToday : null;

/** Lays today's mail out as a meter from 0 to the daily limit, with its stops. */
export const mailLine = (budget: MailBudgetResponse): MailLine => {
  const { sentToday, dailyLimit, warningAt, registrationStopsAt, passwordResetStopsAt } = budget;
  const isFull = sentToday >= dailyLimit;
  const share = dailyLimit > 0 ? Math.min(1, sentToday / dailyLimit) : 1;
  const at: Record<MailStopKind, number> = {
    registration: registrationStopsAt,
    passwordReset: passwordResetStopsAt,
    warning: warningAt,
    limit: dailyLimit
  };
  const stops = ORDER.map((kind) => ({ kind, at: at[kind], reached: sentToday >= at[kind] })).sort(
    (a, b) => a.at - b.at
  );
  // One tick per count, even where two stops share it; a stop at 0 or at the limit is the bar's end.
  const marks = [...new Set([registrationStopsAt, passwordResetStopsAt, warningAt])]
    .filter((count) => count > 0 && count < dailyLimit)
    .sort((a, b) => a - b)
    .map((count) => ({ share: count / dailyLimit, reached: sentToday >= count }));

  return {
    share,
    isFull,
    registrationStopped: !isFull && sentToday >= registrationStopsAt,
    passwordResetStopped: !isFull && sentToday >= passwordResetStopsAt,
    left: Math.max(0, dailyLimit - sentToday),
    untilRegistrationStops: until(registrationStopsAt, sentToday),
    untilPasswordResetStops: until(passwordResetStopsAt, sentToday),
    stops,
    marks
  };
};
