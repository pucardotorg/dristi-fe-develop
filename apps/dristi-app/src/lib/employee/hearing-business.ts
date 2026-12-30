/**
 * Whether a hearing had any business, and if it had none, why (the PRDs' ticket
 * `adjournment-reasons.md`, `ADJ-01`–`ADJ-07`). Order data on a hearing's order only.
 *
 * **Asked the other way round from the PRD.** `ADJ-01` asks "Was the hearing adjourned
 * without any business being done?"; the screen asks "Was any business done in this
 * hearing?" (owner, 2026-12-30), so **`done: false` is the PRD's Yes**.
 *
 * What was done is not asked: the order items and the order's text
 * already record it.
 */

import type { MessageKey } from "@/i18n/messages";

import type { Appearance, AttendanceMark } from "./order-draft";

/** The reasons, in the ticket's order (§2). */
export const NO_BUSINESS_REASONS = [
  "process-awaited",
  "complainant-steps",
  "accused-steps",
  "external-steps",
  "complainant-absent",
  "accused-absent",
  "complainant-sought-time",
  "accused-sought-time",
  "witness-absent",
  "court-steps",
  "court-not-functioning",
  "other",
] as const;

export type NoBusinessReason = (typeof NO_BUSINESS_REASONS)[number];

export const NO_BUSINESS_REASON_LABEL: Record<NoBusinessReason, MessageKey> = {
  "process-awaited": "hearingBusiness_processUpdateAwaited",
  "complainant-steps": "hearingBusiness_complainantStepsPending",
  "accused-steps": "hearingBusiness_accusedStepsPending",
  "external-steps": "hearingBusiness_externalPartyStepsPending",
  "complainant-absent": "hearingBusiness_complainantAbsent",
  "accused-absent": "hearingBusiness_accusedAbsent",
  "complainant-sought-time": "hearingBusiness_complainantSoughtTime",
  "accused-sought-time": "hearingBusiness_accusedSoughtTime",
  "witness-absent": "hearingBusiness_witnessAbsent",
  "court-steps": "hearingBusiness_courtStepsPending",
  "court-not-functioning": "hearingBusiness_courtNotFunctioning",
  other: "hearingBusiness_other",
};

/** What the order keeps. Read the reasons through `noBusinessReasons`, never off this. */
export type HearingBusiness = {
  /** Left out until someone answers: there is no default (`ADJ-02`). */
  done?: boolean;
  /** Reasons a person chose. */
  chosen?: readonly NoBusinessReason[];
  /** Reasons attendance gives that a person took off (`ADJ-06`). */
  removed?: readonly NoBusinessReason[];
  details?: string;
};

type Marks = Readonly<Record<string, AttendanceMark | undefined>>;

/**
 * The reasons attendance gives: a side is absent when any of its parties or advocate
 * lines is marked absent (§2, rows 5 and 6). A PoA holder's absence is not named there,
 * so it gives none. The ticket's other auto-fill rules are not built (`ADJ-08`).
 */
export function reasonsFromAttendance(
  appearances: readonly Appearance[],
  marks: Marks,
): NoBusinessReason[] {
  const absent = (side: Appearance["side"]) =>
    appearances.some(
      (entry) => entry.side === side && entry.kind !== "poa" && marks[entry.id] === "absent",
    );
  return [
    ...(absent("complainant") ? (["complainant-absent"] as const) : []),
    ...(absent("accused") ? (["accused-absent"] as const) : []),
  ];
}

export type NoBusinessReasonEntry = {
  id: NoBusinessReason;
  /** Attendance gave it, not a person (`ADJ-07`). */
  fromAttendance: boolean;
};

/**
 * The reasons as they stand, in the ticket's order. Attendance's are worked out each time
 * rather than saved, so correcting a mark corrects the reason with it.
 */
export function noBusinessReasons(
  business: HearingBusiness | undefined,
  appearances: readonly Appearance[],
  marks: Marks,
): NoBusinessReasonEntry[] {
  const chosen = business?.chosen ?? [];
  const removed = business?.removed ?? [];
  const given = reasonsFromAttendance(appearances, marks).filter((id) => !removed.includes(id));
  return NO_BUSINESS_REASONS.filter((id) => chosen.includes(id) || given.includes(id)).map(
    (id) => ({ id, fromAttendance: !chosen.includes(id) }),
  );
}

/** The record once a person has changed the reasons to `next`. */
export function withReasons(
  business: HearingBusiness | undefined,
  next: readonly NoBusinessReason[],
  appearances: readonly Appearance[],
  marks: Marks,
): HearingBusiness {
  const before = noBusinessReasons(business, appearances, marks);
  const untouched = (id: NoBusinessReason) =>
    before.some((entry) => entry.id === id && entry.fromAttendance);
  return {
    ...business,
    chosen: next.filter((id) => !untouched(id)),
    removed: reasonsFromAttendance(appearances, marks).filter((id) => !next.includes(id)),
  };
}

export type HearingBusinessGap = "answer" | "reasons" | "details";

/**
 * What still holds the order data back from being marked complete (`ADJ-03`, `ADJ-05`),
 * or null. It never holds Send for signing (`SND-04`).
 */
export function hearingBusinessGap(
  business: HearingBusiness | undefined,
  appearances: readonly Appearance[],
  marks: Marks,
): HearingBusinessGap | null {
  if (business?.done === undefined) return "answer";
  if (business.done) return null;
  const reasons = noBusinessReasons(business, appearances, marks);
  if (reasons.length === 0) return "reasons";
  if (reasons.some((entry) => entry.id === "other") && !business.details?.trim()) return "details";
  return null;
}
