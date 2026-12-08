/**
 * Persist one corrected field to the backend case, from the draft the correction screen
 * edited. Reuses the filing form's own evidence/detail builders, so the whole row/section is
 * sent (not just the one key) and the backend resolves the flag on the change. The draft
 * carries the evidence ids seeded when it was hydrated from the case.
 */

import { chequeEvidenceInfo, demandNoticeEvidenceInfo, returnMemoEvidenceInfo } from "./evidence";
import { JURISDICTION_SECTION } from "./case-details-read";
import { parseFieldRef } from "./correction-targets";
import type { CaseFilingRepository } from "./data/repository";
import { jurisdictionDetails } from "./details";
import type { FilingDraft } from "./types";

type SaveApi = Pick<CaseFilingRepository, "updateEvidence" | "saveDetails">;

/**
 * Save the field a flag `ref` names, as the draft now holds it. Returns whether a save was
 * issued (false when the field has no editable backend target, or its row is not on the case).
 */
export async function saveCorrectionField(
  api: SaveApi,
  caseId: string,
  ref: string,
  draft: FilingDraft,
): Promise<boolean> {
  const parsed = parseFieldRef(ref);
  if (!parsed) return false;
  const { fieldId, instance } = parsed;

  if (fieldId.startsWith("CHQ")) {
    const cheque = draft.cheques[instance];
    if (!cheque) return false;
    // CHQ-8/CHQ-9 are the return memo's dates; the rest are the cheque leaf's.
    if (fieldId === "CHQ-8" || fieldId === "CHQ-9") {
      if (!cheque.returnMemoEvidenceId) return false;
      await api.updateEvidence(caseId, cheque.returnMemoEvidenceId, {
        evidenceInfo: returnMemoEvidenceInfo(cheque),
      });
      return true;
    }
    if (!cheque.chequeEvidenceId) return false;
    await api.updateEvidence(caseId, cheque.chequeEvidenceId, {
      evidenceInfo: chequeEvidenceInfo(draft.cheques, instance),
    });
    return true;
  }

  if (fieldId.startsWith("LDN")) {
    const notice = draft.notices[instance];
    if (!notice?.noticeEvidenceId) return false;
    await api.updateEvidence(caseId, notice.noticeEvidenceId, {
      evidenceInfo: demandNoticeEvidenceInfo(notice),
    });
    return true;
  }

  if (fieldId.startsWith("JUR")) {
    const body = jurisdictionDetails(draft);
    if (!body) return false;
    await api.saveDetails(caseId, JURISDICTION_SECTION, body);
    return true;
  }

  return false;
}
