import { peekExtras } from "./peek";
import { isBeforeRegistration, type CaseRecord, type DisposedOutcome } from "./types";

/**
 * The stage a closed case is in (case-lifecycle.md §3.2): Post-Judgement once a
 * judgement is passed, Post-Disposal when it ended without one. View Case shows
 * it under Stage with the outcome beside it (view-case.md DET-04), so the stage
 * never disappears behind the result. Compounded counts as Post-Disposal: the
 * PRD's disposal types call it Settled.
 */
export type ClosingStage = "post-judgement" | "post-disposal";

export function closingStage(outcome: DisposedOutcome): ClosingStage {
  return outcome === "convicted" || outcome === "acquitted" ? "post-judgement" : "post-disposal";
}

/**
 * Header-only facts the PRD adds (DET-02, DET-05). Both are working guesses
 * until product confirms the vocabularies (open questions Q-1, Q-6); they live
 * here so correcting them touches one file.
 */

/** The five secondary stages the legacy product carries under a main stage. */
export type SecondaryStage =
  "delay-condonation" | "notice" | "proclamation-attachment" | "summons" | "warrant";

const SECONDARY_STAGE_LABEL: Record<SecondaryStage, string> = {
  "delay-condonation": "Delay condonation",
  notice: "Notice",
  "proclamation-attachment": "Proclamation & attachment",
  summons: "Summons",
  warrant: "Warrant",
};

export function secondaryStageLabel(stage: SecondaryStage): string {
  return SECONDARY_STAGE_LABEL[stage];
}

const SECONDARY_STAGES: Partial<Record<string, SecondaryStage[]>> = {
  "c-1001": ["summons"],
  "c-1003": ["delay-condonation"],
  "c-1004": ["warrant", "proclamation-attachment"],
};

/**
 * Documents can be submitted once the case is registered, and disposal does
 * not change that (document-submission.md DSB-29). Before registration
 * (Filing to Pending Registration) a case cannot take documents.
 */
export function canSubmitDocuments(record: CaseRecord): boolean {
  return !isBeforeRegistration(record.stage);
}

/** Empty for a disposed case: a closed matter has no process still running. */
export function secondaryStages(record: CaseRecord): SecondaryStage[] {
  if (record.disposal) return [];
  return SECONDARY_STAGES[record.id] ?? [];
}

/**
 * The point in the lifecycle at which a number is generated (view-case.md
 * DET-02), in Kerala's order (case-numbers.md CNO-08 to CNO-11): the filing
 * number when the case is filed as a draft, the CMP number at registration,
 * the ST number at cognizance, the LP number on the long pending register.
 */
export type CaseNumberPoint = "filing" | "registration" | "cognizance" | "long-pending";

const KERALA_NUMBER_POINTS: [RegExp, CaseNumberPoint][] = [
  [/^KL-/, "filing"],
  [/^CMP[\s/]/, "registration"],
  [/^ST[\s/]/, "cognizance"],
  [/^LP[\s/]/, "long-pending"],
];

/** Read from the number's Kerala format; undefined for any other format. */
export function caseNumberPoint(number: string): CaseNumberPoint | undefined {
  return KERALA_NUMBER_POINTS.find(([format]) => format.test(number))?.[1];
}

export type PastCaseNumber = {
  number: string;
  /** Where in the lifecycle it was generated, when its format says so. */
  generatedAt?: CaseNumberPoint;
  /** The day it was generated, ISO. */
  generatedOn?: string;
};

/**
 * Older numbers, newest first. The header shows `record.caseNumber` as the
 * current one, the same number the cases list and the breadcrumb use.
 */
export function caseNumberHistory(record: CaseRecord): PastCaseNumber[] {
  const history: PastCaseNumber[] = [];
  const extras = peekExtras(record.id);
  if (extras.altCaseNumber) {
    history.push({
      number: extras.altCaseNumber,
      generatedAt: caseNumberPoint(extras.altCaseNumber),
      generatedOn: extras.altCaseNumberOn,
    });
  }
  const filingNumber = FILING_NUMBERS[record.id];
  if (filingNumber && filingNumber !== record.caseNumber) {
    history.push({
      number: filingNumber,
      generatedAt: caseNumberPoint(filingNumber),
      generatedOn: record.filedOn,
    });
  }
  return history;
}

const FILING_NUMBERS: Partial<Record<string, string>> = {
  "c-1001": "KL-KLKM-001842-2026",
  "c-1003": "KL-KLEK-001903-2026",
  "c-1005": "KL-KLKM-000221-2023",
  "c-2002": "KL-KLEK-000088-2024",
};
