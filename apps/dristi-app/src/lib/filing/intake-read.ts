/**
 * The upload checklist read back from the backend case, for a browser that does not hold
 * it: another device, or after site data was cleared. The files are on the case already;
 * only which slot each one fills was kept here. This puts each document back in its slot.
 *
 * Where a document goes is read from the case, the inverse of `case-documents.ts`:
 *
 *   - Cheque `i`: the scans its `CHEQUE` and `RETURN_MEMO` rows point at.
 *   - Demand notice `i`: the scan its row points at, and the papers linked to that row
 *     (proof of dispatch, proof of delivery, reply).
 *   - Party `i` (complainant `i`): the documents linked to them (identity proof, PoA,
 *     vakalatnama), and their PoA holder's identity proof, linked to the PoA holder.
 *   - Supporting: a proof of transaction linked to nothing.
 *
 * A slot this browser already fills is left as it is, so nothing here overwrites a newer
 * upload. "Other" documents a party added are not linked to anyone on the case, so they
 * cannot be placed and are left out. Only the file's name and size come back: the bytes
 * stay on the backend, so the slot's preview says the file is not in this browser.
 */

import { intakeChequeGroup, intakeNoticeGroup, intakePartyGroup, uniqueSlotKeys } from "./blank";
import { chequePairs } from "./case-details-read";
import {
  caseDocumentType,
  type CaseDocumentRead,
  type CaseRead,
  type EvidenceRead,
} from "./data/cases-api";
import { intakeSlots } from "./selectors";
import type { Intake, IntakeDocType, IntakeGroup, IntakeSlot, StoredFileRef } from "./types";

/** The prefix of a slot's file id when the file is on the case, not in this browser. */
export const CASE_FILE_PREFIX = "case-document:";

const MIME_BY_EXT: Record<string, string> = {
  PDF: "application/pdf",
  JPG: "image/jpeg",
  JPEG: "image/jpeg",
  PNG: "image/png",
  WEBP: "image/webp",
  HEIC: "image/heic",
};

/** A slot's file reference for a document whose bytes are on the case. */
export function caseFileRef(doc: CaseDocumentRead): StoredFileRef {
  const ext = doc.file_name.includes(".")
    ? (doc.file_name.split(".").pop() ?? "").toUpperCase()
    : "";
  return {
    id: `${CASE_FILE_PREFIX}${doc.case_document_id}`,
    name: doc.file_name,
    size: doc.file_size,
    type: MIME_BY_EXT[ext] ?? "",
    ext,
  };
}

const PARTY_DOC_TYPES: ReadonlySet<IntakeDocType> = new Set(["id-proof", "poa", "vakalatnama"]);
const NOTICE_PAPER_TYPES: ReadonlySet<IntakeDocType> = new Set([
  "dispatch-proof",
  "delivery-proof",
  "notice-reply",
]);

function ordered<T extends { ordinal: number }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => a.ordinal - b.ordinal);
}

export function intakeFromCase(
  read: CaseRead,
  documents: CaseDocumentRead[],
  local: Intake,
): Intake {
  const intake = structuredClone(local);
  const byId = new Map(documents.map((d) => [d.case_document_id, d]));
  // A document is placed once: in the slot this browser already gave it, or the first here.
  const placed = new Set(intakeSlots(intake).flatMap((s) => s.caseDocumentId ?? []));
  const scans = new Set(read.evidence.flatMap((e) => e.case_document_id ?? []));

  const cheques = chequePairs(read);
  const notices = ordered(read.evidence.filter((e) => e.evidence_type === "LEGAL_DEMAND_NOTICE"));
  const complainants = ordered(read.participants.filter((p) => p.role === "COMPLAINANT"));

  // The case may hold more than this browser's checklist has room for.
  const taken = new Set(intakeSlots(intake).map((s) => s.key));
  const grow = (groups: IntakeGroup[], count: number, make: (n: number) => IntakeGroup) => {
    // A checklist with no groups of a kind (a bulk setup) is left alone.
    if (groups.length === 0) return;
    while (groups.length < count) {
      const group = make(groups.length + 1);
      group.slots = uniqueSlotKeys(group.slots, taken);
      groups.push(group);
    }
  };
  grow(intake.cheques, cheques.length, intakeChequeGroup);
  grow(intake.notices, notices.length, intakeNoticeGroup);
  grow(intake.parties, complainants.length, intakePartyGroup);

  const fill = (
    slot: IntakeSlot,
    doc: CaseDocumentRead | undefined,
    link: Pick<IntakeSlot, "linkedParticipantId" | "linkedEvidenceId"> = {},
  ) => {
    if (!doc || slot.file || slot.caseDocumentId || placed.has(doc.case_document_id)) return;
    placed.add(doc.case_document_id);
    Object.assign(slot, { file: caseFileRef(doc), caseDocumentId: doc.case_document_id, ...link });
  };
  const scanOf = (row: EvidenceRead | undefined) =>
    row?.case_document_id ? byId.get(row.case_document_id) : undefined;
  const linked = (slot: IntakeSlot, match: (d: CaseDocumentRead) => boolean) =>
    documents.find(
      (d) =>
        !placed.has(d.case_document_id) &&
        d.document_type === caseDocumentType(slot.docType) &&
        match(d),
    );

  intake.cheques.forEach((group, i) => {
    for (const slot of group.slots) {
      if (slot.docType === "cheque-front") fill(slot, scanOf(cheques[i]?.cheque));
      if (slot.docType === "return-memo") fill(slot, scanOf(cheques[i]?.memo));
    }
  });

  intake.notices.forEach((group, i) => {
    const notice = notices[i];
    if (!notice) return;
    for (const slot of group.slots) {
      if (slot.docType === "demand-notice") fill(slot, scanOf(notice));
      if (NOTICE_PAPER_TYPES.has(slot.docType)) {
        const doc = linked(slot, (d) => d.case_evidence_id === notice.case_evidence_id);
        fill(slot, doc, { linkedEvidenceId: notice.case_evidence_id });
      }
    }
  });

  intake.parties.forEach((group, i) => {
    const complainant = complainants[i];
    if (!complainant) return;
    const holder = read.poa_mandates.find(
      (m) => m.represented_participant_id === complainant.case_participant_id,
    )?.poa_participant_id;
    for (const slot of group.slots) {
      const owner =
        slot.docType === "poa-holder-id-proof"
          ? holder
          : PARTY_DOC_TYPES.has(slot.docType)
            ? complainant.case_participant_id
            : undefined;
      if (!owner) continue;
      fill(
        slot,
        linked(slot, (d) => d.case_participant_id === owner),
        { linkedParticipantId: owner },
      );
    }
  });

  for (const slot of intake.supporting) {
    fill(
      slot,
      linked(
        slot,
        (d) => !d.case_participant_id && !d.case_evidence_id && !scans.has(d.case_document_id),
      ),
    );
  }

  return intake;
}
