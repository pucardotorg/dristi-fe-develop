/**
 * Cases list domain shapes.
 *
 * Stages are the 17 primary stages of the case lifecycle PRD
 * (case-lifecycle.md §3.2) and outcomes its LCY-13 list. The seven older
 * stage values stay readable through `prdStage` until stored data moves.
 */

import type { CaseTypeCode } from "./case-type";

/** The 17 primary stages of case-lifecycle.md §3.2, in its order. */
export type CaseStage =
  | "filing"
  | "scrutiny"
  | "pending-correction"
  | "pending-registration"
  | "pending-cognizance"
  | "pending-appearance"
  | "bail-and-plea"
  | "mediation"
  | "complainant-evidence"
  | "examination-of-accused"
  | "defence-evidence"
  | "arguments"
  | "pending-judgement"
  | "post-judgement"
  | "post-disposal"
  | "long-pending-register"
  | "record-room";

/** @deprecated The seven stages before the PRD's 17. Read through `prdStage`. */
export type LegacyStage = "cognizance" | "summons" | "appearance" | "evidence" | "judgment";

export type ActiveStage = CaseStage | LegacyStage;

/** The case outcomes of case-lifecycle.md LCY-13. `compounded` is the old word for Settled. */
export type DisposedOutcome =
  | "convicted"
  | "acquitted"
  | "dismissed"
  | "withdrawn"
  | "settled"
  | "transferred"
  | "abated"
  /** @deprecated use "settled" */
  | "compounded";

/**
 * A folder in the grid. Every view folds: the live views fold by stage, Disposed
 * folds by outcome, and Bookmarked folds by stage plus one `disposed` folder —
 * a bookmark is a personal marker that outlives disposal, so its cases span both
 * statuses and need somewhere to land.
 */
export type BucketKey = ActiveStage | DisposedOutcome | "disposed";

export type Parties = {
  complainant: string;
  accused: string;
};

export type CounselSide = "complainant" | "accused";

/** Advocates on record for each side. Either side may be absent or several. */
export type CaseCounsel = {
  complainant?: string[];
  accused?: string[];
};

export type CaseRecord = {
  id: string;
  /** Registered number. Two formats coexist — see cases brief §12 Q5. */
  caseNumber: string;
  /**
   * Section 138 NI Act or Section 25 PSS Act (PSS PRD `PSS-01`). Absent means Section
   * 138: every case filed before the PSS type is one.
   */
  caseType?: CaseTypeCode;
  /** Cause title. Every case on this list has both sides named. */
  parties: Parties;
  /** Counsel on record, split by side. Absent before a vakalat is filed. */
  counsel?: CaseCounsel;
  court: string;
  filedOn: string;
  updatedOn: string;
  /** Short plain-language note of the latest registry / order activity. */
  latestUpdate: string;
  stage: ActiveStage;
  /** Where the case actually sits inside the stage. Often absent. */
  substage?: string;
  /** Next listed hearing — absent before listing or after disposal. */
  nextHearing?: {
    on: string;
    purpose: string;
  };
  /** Last completed hearing date, when one exists. */
  previousHearingOn?: string;
  longPending: boolean;
  bookmarked: boolean;
  disposal?: {
    outcome: DisposedOutcome;
    on: string;
  };
  /**
   * The case's six-digit access code: printed on the summons, and asked of anyone
   * joining the case (JOIN-13). Absent where it is not known. Who may see it on the
   * case page is `canSeeAccessCode` (`lib/cases/access-code.ts`).
   */
  accessCode?: string;
};

/** The PRD's 17 primary stages, in its order and words (case-lifecycle.md §3.2). */
export const ACTIVE_STAGES: { value: CaseStage; label: string }[] = [
  { value: "filing", label: "Filing" },
  { value: "scrutiny", label: "Scrutiny" },
  { value: "pending-correction", label: "Pending Correction" },
  { value: "pending-registration", label: "Pending Registration" },
  { value: "pending-cognizance", label: "Pending Cognizance" },
  { value: "pending-appearance", label: "Pending Appearance" },
  { value: "bail-and-plea", label: "Bail & Recording of Plea" },
  { value: "mediation", label: "Mediation" },
  { value: "complainant-evidence", label: "Complainant Evidence" },
  { value: "examination-of-accused", label: "Examination of Accused" },
  { value: "defence-evidence", label: "Defence Evidence" },
  { value: "arguments", label: "Arguments" },
  { value: "pending-judgement", label: "Pending Judgement" },
  { value: "post-judgement", label: "Post-Judgement" },
  { value: "post-disposal", label: "Post-Disposal" },
  { value: "long-pending-register", label: "Moved to Long Pending Register" },
  { value: "record-room", label: "Consigned to Record Room" },
];

const LEGACY_STAGE: Record<LegacyStage, CaseStage> = {
  cognizance: "pending-cognizance",
  summons: "pending-appearance",
  appearance: "bail-and-plea",
  evidence: "complainant-evidence",
  judgment: "pending-judgement",
};

function isLegacyStage(stage: ActiveStage): stage is LegacyStage {
  return Object.hasOwn(LEGACY_STAGE, stage);
}

/** The PRD stage for any stored value, old ones included. */
export function prdStage(stage: ActiveStage): CaseStage {
  return isLegacyStage(stage) ? LEGACY_STAGE[stage] : stage;
}

/** Before registration there is no case number: Filing up to Pending Registration (§3.2, 1–4). */
export function isBeforeRegistration(stage: ActiveStage): boolean {
  const prd = prdStage(stage);
  return (
    prd === "filing" ||
    prd === "scrutiny" ||
    prd === "pending-correction" ||
    prd === "pending-registration"
  );
}

/** The PRD's case outcomes, in LCY-13's order and words. */
export const DISPOSED_OUTCOMES: { value: DisposedOutcome; label: string }[] = [
  { value: "convicted", label: "Convicted" },
  { value: "acquitted", label: "Acquitted" },
  { value: "dismissed", label: "Dismissed" },
  { value: "withdrawn", label: "Withdrawn" },
  { value: "settled", label: "Settled" },
  { value: "transferred", label: "Transferred" },
  { value: "abated", label: "Abated" },
];

export function stageLabel(stage: ActiveStage): string {
  const prd = prdStage(stage);
  return ACTIVE_STAGES.find((s) => s.value === prd)?.label ?? prd;
}

export function outcomeLabel(outcome: DisposedOutcome): string {
  const current = outcome === "compounded" ? "settled" : outcome;
  return DISPOSED_OUTCOMES.find((o) => o.value === current)?.label ?? current;
}

export function bucketLabel(bucket: BucketKey): string {
  if (bucket === "disposed") return "Disposed";
  return (
    ACTIVE_STAGES.find((s) => s.value === bucket)?.label ??
    DISPOSED_OUTCOMES.find((o) => o.value === bucket)?.label ??
    bucket
  );
}

/** "14 March 2023" — no abbreviation, so translated months stay readable. */
export function formatCaseDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function partiesLabel(record: CaseRecord): string {
  return `${record.parties.complainant} v. ${record.parties.accused}`;
}

export function counselFor(record: CaseRecord, side: CounselSide): string[] {
  return record.counsel?.[side]?.filter((name) => name.length > 0) ?? [];
}

/** "A and B", "A, B and C" — a cause title reads as a sentence, not a CSV. */
export function formatCounselList(names: string[]): string {
  return new Intl.ListFormat("en-IN", {
    style: "long",
    type: "conjunction",
  }).format(names);
}

export function allCounselNames(record: CaseRecord): string {
  return [...counselFor(record, "complainant"), ...counselFor(record, "accused")].join(" ");
}

/** A category of the case file (case-file.md §1). Its place in the case file is set per state. */
export type CaseFileCategory =
  | "synopsis"
  | "complaint"
  | "original-filing"
  | "vakalatnamas"
  | "affidavits"
  | "applications"
  | "orders"
  | "judgment"
  | "roznamas"
  | "recorded-statements"
  | "processes"
  | "bail-bonds"
  | "payment-receipts"
  | "other-documents";

/**
 * One document in a case's case file (case-file.md §1, §3.1). Exhibits are not a
 * category of their own here: a document with an exhibit number is also shown under
 * Exhibits.
 */
export type CaseFileDocument = {
  id: string;
  category: CaseFileCategory;
  /** Its name in the case file, as case-file.md §3.1 gives it. */
  name: string;
  /** Public URL of its PDF. */
  href: string;
  /** 1-based page in `href`, when the document is one page of a larger PDF. */
  page?: number;
  /** False where the downloaded case file gives it no docket page: court-made documents. */
  docket?: boolean;
  /** Orders only: the ids of the documents the order is linked to (case-file.md §1.1). */
  linkedTo?: string[];
  /** A document submitted with an application or a bail bond: that document's id. */
  submittedWith?: string;
  /** An objection: the id of the application it objects to (case-file.md CFL-05). */
  objectsTo?: string;
  /** An execution report: the id of the process it reports on. */
  reportOn?: string;
};
