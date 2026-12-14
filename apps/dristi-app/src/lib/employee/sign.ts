import { SIGN_BAIL_BOND_QUEUE_COUNT } from "./sign-bail-bonds";
import { SIGN_EVIDENCE_QUEUE_COUNT } from "./sign-evidence";
import { SIGN_FORM_QUEUE_COUNT } from "./sign-forms";
import { WITNESS_DEPOSITION_QUEUE_COUNT } from "./sign-witness-deposition";

/**
 * One Sign row for the bench (court rail cleanup v1, owner 2026-11-23): the four signing
 * queues that used to be four rows — forms, bail bonds, witness depositions, evidence —
 * open as one screen with a pill per kind. Each kind is still its own queue with its own
 * data module; this file only names them and adds them up, so the rail's count and the
 * screen's pills cannot disagree.
 */

export const SIGN_HREF = "/employee/sign";

export type SignKind = "forms" | "bail-bonds" | "deposition" | "evidence";

export type SignKindMeta = {
  id: SignKind;
  /** A message key. */
  label: string;
  /** What is waiting in that queue — demo data, the queue's own count. */
  count: number;
};

export const SIGN_KINDS: readonly SignKindMeta[] = [
  { id: "forms", label: "signScreen_kindForms", count: SIGN_FORM_QUEUE_COUNT },
  { id: "bail-bonds", label: "signScreen_kindBailBonds", count: SIGN_BAIL_BOND_QUEUE_COUNT },
  {
    id: "deposition",
    label: "signScreen_kindWitnessDeposition",
    count: WITNESS_DEPOSITION_QUEUE_COUNT,
  },
  { id: "evidence", label: "signScreen_kindEvidence", count: SIGN_EVIDENCE_QUEUE_COUNT },
];

export const DEFAULT_SIGN_KIND: SignKind = "forms";

export function isSignKind(value: string | null | undefined): value is SignKind {
  return SIGN_KINDS.some((kind) => kind.id === value);
}

/** The kind a `?kind=` value names, or the first kind when it names none. */
export function signKindFrom(value: string | null | undefined): SignKind {
  return isSignKind(value) ? value : DEFAULT_SIGN_KIND;
}

/** Everything waiting across the four kinds — the Sign row's count. */
export function signQueueTotal(kinds: readonly SignKindMeta[] = SIGN_KINDS): number {
  return kinds.reduce((total, kind) => total + kind.count, 0);
}

/** The link to one kind's pill on the Sign screen. */
export function signKindHref(kind: SignKind): string {
  return kind === DEFAULT_SIGN_KIND ? SIGN_HREF : `${SIGN_HREF}?kind=${kind}`;
}
