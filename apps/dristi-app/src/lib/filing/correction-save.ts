/**
 * Persist one corrected field to the backend case, from the draft the correction screen
 * edited. Reuses the filing form's own evidence and party builders, so the whole row (or party)
 * is sent, not just the one key, and the backend resolves the flag on the change. The draft
 * carries the evidence and participant ids seeded when it was hydrated from the case.
 */

import { chequeEvidenceInfo, demandNoticeEvidenceInfo, returnMemoEvidenceInfo } from "./evidence";
import { parseFieldRef } from "./correction-targets";
import type { CaseFilingRepository } from "./data/repository";
import { complainantBodies, patchFor, type AnyPartyInput } from "./parties";
import { addressFilled } from "./selectors";
import type { FilingDraft } from "./types";

type SaveApi = Pick<CaseFilingRepository, "updateEvidence" | "updateParticipant">;

/**
 * Told when a complainant was written to the case, with the body that was sent, so the caller
 * can record it on the draft as what the case now holds. Without that the next write would
 * still compare against the body from before this one, and the form's own autosave would
 * send the same party again.
 */
export type PartySaved = (instance: number, savedBody: string) => void;

/**
 * Save the field a flag `ref` names, as the draft now holds it. Returns whether a save was
 * issued (false when the field has no editable backend target, its row is not on the case,
 * or there is nothing to send yet).
 */
export async function saveCorrectionField(
  api: SaveApi,
  caseId: string,
  ref: string,
  draft: FilingDraft,
  onPartySaved?: PartySaved,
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

  if (fieldId.startsWith("LIT")) {
    const complainant = draft.complainants[instance];
    const participantId = complainant?.caseParticipantIds?.[0];
    if (!complainant || !participantId) return false;

    // A party is written whole — the backend cannot tell which of its values changed, and
    // answers every open flag on it from this one write. So it is never written half-typed:
    // an address missing a part is refused, and the screen commits as typing pauses.
    if (complainant.type === "individual" && !addressFilled(complainant.res)) return false;

    // What the case holds, as the body last written: only a party that differs from it is sent,
    // since sending an unchanged one would answer its other flags as corrected for nothing.
    const savedJson = complainant.savedBodies?.[0];
    // These are JSON of the `PartyInput` this module's builders wrote, so the shape holds.
    const before = savedJson ? (JSON.parse(savedJson) as AnyPartyInput) : undefined;
    const wasSelf = !!before && "self" in before && before.self === true;
    const body = complainantBodies(complainant, wasSelf)[0];
    if (!body) return false;
    const json = JSON.stringify(body);
    if (json === savedJson) return false;

    await api.updateParticipant(caseId, participantId, patchFor(body, before));
    onPartySaved?.(instance, json);
    return true;
  }

  return false;
}
