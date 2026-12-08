/**
 * Assemble the inputs the existing correction screen needs from the backend, so it can run
 * against a real case instead of the sandbox tasks store.
 *
 * The screen reads a fully-populated filing *draft* (by `DefectTarget`) and a list of FE
 * `Defect`s. Here we (1) hydrate a draft with the case's values at the flagged sections, and
 * (2) turn the backend corrections into the `Defect[]` the screen reads — field flags the
 * form can render, with their filed value as the baseline. Documents and fields the form has
 * no control for are assembled by a later step. Pure, so it is tested without the screen.
 */

import type { Defect } from "@/lib/tasks/types";

import { syncIntakeCounts } from "./blank";
import { chequesFromCase, jurisdictionFromCase, noticesFromCase } from "./case-details-read";
import { accusedFromCase, complainantsFromCase } from "./case-read";
import { fieldTargetForRef } from "./correction-targets";
import type { CaseRead } from "./data/cases-api";
import type { CorrectionDefect, Corrections } from "./data/repository";
import { chequeSourceSlot, noticeSourceSlot } from "./selectors";
import { readTarget } from "./targets";
import type { FilingDraft, UserProfile } from "./types";

/**
 * Put the backend case's filed values on a draft, at the sections a scrutiny flag can point
 * at: cheques (with their return memos), demand notices, jurisdiction, and the complainants.
 * The rest of the draft stays as it was — the correction screen only reads the flagged parts.
 */
export function hydrateCorrectionDraft(
  read: CaseRead,
  draft: FilingDraft,
  profile: UserProfile | null,
): FilingDraft {
  const next: FilingDraft = {
    ...draft,
    cheques: chequesFromCase(read, draft.cheques),
    notices: noticesFromCase(read, draft.notices),
    complainants: complainantsFromCase(read, draft.complainants, profile).parties,
    accused: accusedFromCase(read, draft.accused).parties,
  };
  jurisdictionFromCase(read, next);
  // Grow the upload groups to match the cheques and notices just added, then point each
  // source slot at the scan the case already holds.
  syncIntakeCounts(next);
  linkSourceDocuments(read, next);
  return next;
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
 * A flag already kept as filed (explained on an earlier visit) opens as kept, with its
 * explanation, so the screen agrees with the backend that it is answered.
 *
 * `byN` maps each defect's number back to its backend flag (ref + flag id), so a commit can
 * route the edit or the keep to the right backend call. `unshown` lists the flags the screen
 * cannot render (documents, sections, oaths and fields with no form control). The backend
 * refuses a resubmit while any of them is unanswered (spec 0024 §5.3, `E09022`).
 */
export function buildCorrectionDefects(
  corrections: Corrections,
  draft: FilingDraft,
): { defects: Defect[]; byN: Map<number, CorrectionDefect>; unshown: CorrectionDefect[] } {
  const defects: Defect[] = [];
  const byN = new Map<number, CorrectionDefect>();
  const unshown: CorrectionDefect[] = [];
  for (const item of [...corrections.flags, ...corrections.documentIssues]) {
    const target =
      item.kind === "field" ? fieldTargetForRef(item.ref, item.label, item.section) : null;
    if (!target) {
      unshown.push(item);
      continue;
    }
    const n = defects.length + 1;
    const valueAtReturn = readTarget(draft, target);
    const kept = item.answered && item.answerKind === "explained" && item.answer;
    defects.push({
      n,
      target,
      note: item.note,
      valueAtReturn,
      ...(kept
        ? {
            resolution: {
              how: "kept" as const,
              value: valueAtReturn ?? "",
              reason: item.answer ?? "",
              at: new Date().toISOString(),
            },
          }
        : {}),
    });
    byN.set(n, item);
  }
  return { defects, byN, unshown };
}
