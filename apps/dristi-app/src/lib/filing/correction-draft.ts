/**
 * Assemble the inputs the existing correction screen needs from the backend, so it can run
 * against a real case instead of the sandbox tasks store.
 *
 * The screen reads a fully-populated filing *draft* (by `DefectTarget`) and a list of FE
 * `Defect`s. Here we (1) hydrate a draft with the case's values at the flagged sections, and
 * the case's documents on their slots, and (2) turn the backend corrections into the
 * `Defect[]` the screen reads — field flags the form can render, with their filed value as the
 * baseline, and document flags pointing at the slot that holds the document. Fields the form
 * has no control for are left out. Pure, so it is tested without the screen.
 */

import type { Defect, DefectTarget, DocTarget } from "@/lib/tasks/types";

import { syncIntakeCounts } from "./blank";
import { chequesFromCase, jurisdictionFromCase, noticesFromCase } from "./case-details-read";
import { accusedFromCase, complainantsFromCase, witnessesFromCase } from "./case-read";
import { linkDocumentSlots, slotForFlaggedDocument } from "./correction-documents";
import { accusedRowForOrdinal, fieldTargetForRef } from "./correction-targets";
import type { CaseDocumentRead, CaseRead } from "./data/cases-api";
import type { CorrectionDefect, Corrections } from "./data/repository";
import { caseDocumentRefId } from "./files";
import { chequeSourceSlot, noticeSourceSlot } from "./selectors";
import { readTarget } from "./targets";
import type { FilingDraft, UserProfile } from "./types";

const CORRECTION_DRAFT_PREFIX = "corr-";

/**
 * Which version of `hydrateCorrectionDraft` built a draft (`FilingDraft.correctionHydration`).
 * Raise it when hydration starts to fill something the screen reads, and every draft built
 * before is rebuilt from the case the next time it is opened.
 *   2 — the parties come from the case alone;  3 — the case's documents on their slots, witnesses.
 */
export const CORRECTION_HYDRATION_VERSION = 3;

/** The browser draft id a correction uses for a case — stable, so reopening reuses it. */
export function correctionDraftId(caseId: string): string {
  return `${CORRECTION_DRAFT_PREFIX}${caseId}`;
}

/**
 * Whether a draft is a correction's working copy of a case. A correction changes the case only
 * through its own writes — it replaces a flagged document, never deletes and re-adds it — so the
 * filing code that would delete or upload a document on a file change checks this first.
 */
export function isCorrectionDraft(draft: Pick<FilingDraft, "id">): boolean {
  return draft.id.startsWith(CORRECTION_DRAFT_PREFIX);
}

/**
 * Put the backend case's filed values on a draft, at the sections a scrutiny flag can point
 * at: cheques (with their return memos), demand notices, jurisdiction, and the complainants.
 * The rest of the draft stays as it was — the correction screen only reads the flagged parts.
 */
export function hydrateCorrectionDraft(
  read: CaseRead,
  draft: FilingDraft,
  profile: UserProfile | null,
  documents: CaseDocumentRead[] = [],
): FilingDraft {
  const next: FilingDraft = {
    ...draft,
    cheques: chequesFromCase(read, draft.cheques),
    notices: noticesFromCase(read, draft.notices),
    // The parties are the case's alone. Merged against the blank draft's starter row (as the
    // filing step does for typing not yet saved), that untouched row stayed first and pushed
    // the real party to index 1 — so a correction aimed at complainant 0 (`LIT-5[0]`) read
    // the blank row: an empty field, beside a stray "Complainant 1" tab.
    complainants: orStarter(complainantsFromCase(read, [], profile).parties, draft.complainants),
    accused: orStarter(accusedFromCase(read, []).parties, draft.accused),
    witnesses: orStarter(witnessesFromCase(read, []).parties, draft.witnesses),
    correctionHydration: CORRECTION_HYDRATION_VERSION,
  };
  jurisdictionFromCase(read, next);
  // Grow the upload groups to match the cheques and notices just added, then point each
  // source slot at the scan the case already holds.
  syncIntakeCounts(next);
  linkSourceDocuments(read, next);
  linkDocumentSlots(documents, next);
  return next;
}

/** The case's parties, or the draft's own starter row when the case has none (the form needs one). */
function orStarter<T>(fromCase: T[], starter: T[]): T[] {
  return fromCase.length > 0 ? fromCase : starter;
}

/**
 * Point each cheque/return-memo/notice source slot at the scan its evidence row already
 * links on the case. The correction screen mounts the real e-filing sections, whose
 * autosave reads the linked scan from the slot: without this it reads `null` and a save
 * would try to un-link the document — a change outside the flagged scope the backend
 * refuses (E07029). With the real id in place the autosave sees no change and stays quiet.
 */
function linkSourceDocuments(read: CaseRead, draft: FilingDraft): void {
  const docOf = (evidenceId: string | undefined): string | undefined =>
    evidenceId
      ? (read.evidence.find((e) => e.case_evidence_id === evidenceId)?.case_document_id ??
        undefined)
      : undefined;

  draft.cheques.forEach((cheque, index) => {
    const frontDoc = docOf(cheque.chequeEvidenceId);
    const front = chequeSourceSlot(draft, index, "cheque-front");
    if (front && frontDoc) front.caseDocumentId = frontDoc;

    const memoDoc = docOf(cheque.returnMemoEvidenceId);
    const memo = chequeSourceSlot(draft, index, "return-memo");
    if (memo && memoDoc) memo.caseDocumentId = memoDoc;
  });

  draft.notices.forEach((notice, index) => {
    const noticeDoc = docOf(notice.noticeEvidenceId);
    const slot = noticeSourceSlot(draft, index, "demand-notice");
    if (slot && noticeDoc) slot.caseDocumentId = noticeDoc;
  });
}

/**
 * The backend corrections as the correction screen's `Defect[]`: each field flag the form can
 * render, with the filed value (read from the hydrated draft) as the baseline the screen
 * measures a change against. Documents and fields with no form control are left out here.
 *
 * `byN` maps each defect's number back to its backend flag (ref + flag id), so a commit can
 * route the edit or the keep to the right backend call.
 *
 * `labelFor` lets the caller replace the backend's terse flag label with the form's own label
 * for a field (so a correction reads "Date of cause of action", as the form does, not the
 * officer's "Cause of action"); it returns `undefined` to keep the backend label.
 */
export function buildCorrectionDefects(
  corrections: Corrections,
  draft: FilingDraft,
  labelFor?: (target: DefectTarget) => string | undefined,
): { defects: Defect[]; byN: Map<number, CorrectionDefect> } {
  const defects: Defect[] = [];
  const byN = new Map<number, CorrectionDefect>();
  for (const item of [...corrections.flags, ...corrections.documentIssues]) {
    if (item.kind === "document") {
      // The flag names the document; the slot that holds it is where it is replaced. One the
      // form has no slot for (a custom "other" document) is left out, as an unmapped field is.
      const slot = slotForFlaggedDocument(draft, item.ref);
      if (!slot) continue;
      const target: DocTarget = {
        kind: "doc",
        step: "upload",
        slotKey: slot.key,
        label: item.label || slot.label,
        sectionLabel: "Documents",
      };
      const n = defects.length + 1;
      defects.push({
        n,
        target,
        // What was wrong with the scan, then the officer's words — the whole instruction.
        note: [item.reason, item.note].filter(Boolean).join(" — "),
        // The file scrutiny saw, as the slot named it — not whatever the slot holds now, so
        // the screen still knows it was replaced after a reload.
        valueAtReturn: caseDocumentRefId(item.ref),
      });
      byN.set(n, item);
      continue;
    }
    if (item.kind !== "field") continue;
    const target = fieldTargetForRef(item.ref, item.label, item.section);
    if (!target) continue;
    if (target.kind === "field" && target.step === "accused") {
      // The flag's index counts accused people; the form's rows are accused parties.
      const row = accusedRowForOrdinal(draft, target.instance ?? 0);
      if (row === undefined) continue;
      target.instance = row;
    }
    const better = labelFor?.(target);
    if (better && target.kind === "field") target.label = better;
    const n = defects.length + 1;
    defects.push({ n, target, note: item.note, valueAtReturn: readTarget(draft, target) });
    byN.set(n, item);
  }
  return { defects, byN };
}
