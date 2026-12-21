/**
 * Adjournment, in a hearing's order data: was the hearing adjourned, and if so why
 * (PRDs/tickets/adjournment-reasons.md, on dristi-be's `prds` branch).
 *
 * The question has no default: the order data filler always answers it. On Yes, the
 * reasons the system can tell are ticked for them, and they change the list as they see
 * fit. In this prototype one reason is always ticked, to show the mechanism; the real
 * rules (attendance, process status, pending tasks) are in the ticket and not built.
 */

/** The reasons, in the ticket's order. */
export const ADJOURNMENT_REASON_IDS = [
  "process-update",
  "complainant-steps",
  "accused-steps",
  "external-steps",
  "complainant-absent",
  "accused-absent",
  "complainant-time",
  "accused-time",
  "witness-absent",
  "court-steps",
  "court-not-functioning",
  "other",
] as const;

export type AdjournmentReasonId = (typeof ADJOURNMENT_REASON_IDS)[number];

export type Adjournment = {
  /** Left out until the question is answered: it is never pre-filled. */
  adjourned?: boolean;
  reasons: readonly AdjournmentReasonId[];
  /** The reasons the system ticked, so the screen can say which ones it filled in. */
  autoFilled: readonly AdjournmentReasonId[];
  details: string;
};

/** What a hearing's order starts with: nothing answered. */
export const EMPTY_ADJOURNMENT: Adjournment = { reasons: [], autoFilled: [], details: "" };

/**
 * The reasons the system would tick. A stand-in: always the first reason, whatever the
 * case, until the rules in the ticket are built.
 */
export function autoFilledReasons(): readonly AdjournmentReasonId[] {
  return ["process-update"];
}

/**
 * Answers the question. Yes ticks the auto-filled reasons the first time it is given;
 * answering Yes again after No keeps what was chosen before. No keeps the reasons and
 * details too, so flipping back does not lose them, but only a Yes reads them.
 */
export function answerAdjourned(current: Adjournment, adjourned: boolean): Adjournment {
  if (!adjourned) return { ...current, adjourned };
  const firstYes = current.reasons.length === 0 && current.autoFilled.length === 0;
  if (!firstYes) return { ...current, adjourned };
  const auto = autoFilledReasons();
  return { ...current, adjourned, reasons: auto, autoFilled: auto };
}

/** Sets the chosen reasons, in the ticket's order whatever order they were picked in. */
export function chooseReasons(
  current: Adjournment,
  reasons: readonly AdjournmentReasonId[],
): Adjournment {
  const chosen = new Set(reasons);
  return { ...current, reasons: ADJOURNMENT_REASON_IDS.filter((id) => chosen.has(id)) };
}

export type AdjournmentGap = "answer" | "details";

/**
 * What is still missing: the answer itself, and the details when Other is among the
 * reasons. Nothing else is required.
 */
export function adjournmentGaps(adjournment: Adjournment): AdjournmentGap[] {
  if (adjournment.adjourned === undefined) return ["answer"];
  if (
    adjournment.adjourned &&
    adjournment.reasons.includes("other") &&
    adjournment.details.trim() === ""
  ) {
    return ["details"];
  }
  return [];
}
