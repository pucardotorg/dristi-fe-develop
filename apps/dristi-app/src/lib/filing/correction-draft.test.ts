import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { blankAccused, createBlankDraft } from "./blank";
import {
  CORRECTION_HYDRATION_VERSION,
  buildCorrectionDefects,
  hydrateCorrectionDraft,
  isCorrectionDraft,
} from "./correction-draft";
import type { CaseRead } from "./data/cases-api";
import type { Corrections, CorrectionDefect } from "./data/repository";
import { caseDocumentRefId } from "./files";
import { chequeSourceSlot, intakeSlots, noticeSourceSlot } from "./selectors";

function defect(over: Partial<CorrectionDefect>): CorrectionDefect {
  return {
    id: "x",
    ref: "",
    kind: "field",
    label: "L",
    section: "S",
    reason: null,
    note: "",
    answer: null,
    ...over,
  };
}

function corrections(over: Partial<Corrections> = {}): Corrections {
  return { open: true, round: 2, comment: "", flags: [], documentIssues: [], ...over };
}

const EMPTY_CASE: CaseRead = {
  participants: [],
  representations: [],
  poa_mandates: [],
  evidence: [],
  details: {},
  affidavit: null,
};

describe("buildCorrectionDefects", () => {
  it("maps a cheque-date flag to its target, with the filed value as the baseline", () => {
    const draft = createBlankDraft("d1");
    draft.cheques[0].dateOnCheque = "2026-05-14";
    const { defects, byN } = buildCorrectionDefects(
      corrections({
        flags: [
          defect({
            id: "flag-1",
            ref: "CHQ-1[0]",
            label: "Date on cheque",
            section: "Cheque 1",
            note: "wrong",
          }),
        ],
      }),
      draft,
    );
    assert.equal(defects.length, 1);
    assert.equal(defects[0]?.n, 1);
    assert.equal(defects[0]?.note, "wrong");
    assert.equal(defects[0]?.valueAtReturn, "2026-05-14");
    assert.deepEqual(defects[0]?.target, {
      kind: "field",
      step: "cheque",
      instance: 0,
      field: "dateOnCheque",
      label: "Date on cheque",
      sectionLabel: "Cheque 1",
    });
    // byN maps the defect number back to its backend flag, for routing commits.
    assert.equal(byN.get(1)?.id, "flag-1");
    assert.equal(byN.get(1)?.ref, "CHQ-1[0]");
  });

  it("leaves out documents and the auto-derived dates the form does not correct", () => {
    const draft = createBlankDraft("d2");
    const { defects } = buildCorrectionDefects(
      corrections({
        flags: [defect({ ref: "JUR-9", label: "Cause of action" })], // derived, read-only
        documentIssues: [defect({ ref: "doc-1", kind: "document", label: "Scan" })],
      }),
      draft,
    );
    assert.equal(defects.length, 0);
  });
});

describe("buildCorrectionDefects — a flagged document", () => {
  /** A draft whose complainant holds an identity proof on the case. */
  function draftWithIdProof() {
    const draft = createBlankDraft("d-doc");
    draft.complainants[0].caseParticipantIds = ["p-1"];
    const slot = intakeSlots(draft.intake).find((s) => s.docType === "id-proof");
    assert.ok(slot);
    slot.caseDocumentId = "doc-1";
    return { draft, slot };
  }

  it("points at the slot that holds the document, with the scan scrutiny saw as the baseline", () => {
    const { draft, slot } = draftWithIdProof();
    const { defects, byN } = buildCorrectionDefects(
      corrections({
        documentIssues: [
          defect({
            id: "flag-d",
            ref: "doc-1",
            kind: "document",
            label: "Identity proof",
            reason: "Blurry / unreadable",
            note: "cannot read the number",
          }),
        ],
      }),
      draft,
    );
    assert.equal(defects.length, 1);
    assert.deepEqual(defects[0]?.target, {
      kind: "doc",
      step: "upload",
      slotKey: slot.key,
      label: "Identity proof",
      sectionLabel: "Documents",
    });
    // The reason and the officer's words together are the whole instruction.
    assert.equal(defects[0]?.note, "Blurry / unreadable — cannot read the number");
    // Not whatever the slot holds now, so a replacement still reads as one after a reload.
    assert.equal(defects[0]?.valueAtReturn, caseDocumentRefId("doc-1"));
    assert.equal(byN.get(1)?.id, "flag-d");
  });

  it("is still found after the document has been replaced", () => {
    const { draft, slot } = draftWithIdProof();
    slot.caseDocumentId = "doc-2";
    slot.correctionReplacement = { flaggedDocumentId: "doc-1", fileId: "local-1" };
    const { defects } = buildCorrectionDefects(
      corrections({
        documentIssues: [defect({ ref: "doc-1", kind: "document", label: "Identity proof" })],
      }),
      draft,
    );
    assert.equal(defects.length, 1);
  });

  it("leaves out a document the form has no slot for", () => {
    const { draft } = draftWithIdProof();
    const { defects } = buildCorrectionDefects(
      corrections({ documentIssues: [defect({ ref: "unknown-doc", kind: "document" })] }),
      draft,
    );
    assert.equal(defects.length, 0);
  });
});

describe("buildCorrectionDefects — accused and witnesses", () => {
  it("translates a flag on the third accused person to the row that holds them", () => {
    const draft = createBlankDraft("d-acc");
    draft.accused = [blankAccused(), blankAccused()];
    draft.accused[0].type = "institution";
    draft.accused[0].caseParticipantIds = ["a", "b"];
    draft.accused[1].type = "individual";
    draft.accused[1].name = "rohan";
    draft.accused[1].caseParticipantIds = ["c"];
    const { defects } = buildCorrectionDefects(
      corrections({
        flags: [defect({ ref: "ACC-2[2]", label: "Full name", section: "Accused 3" })],
      }),
      draft,
    );
    assert.equal(defects.length, 1);
    const target = defects[0]?.target;
    assert.equal(target?.kind === "field" && target.instance, 1);
    assert.equal(defects[0]?.valueAtReturn, "rohan");
  });

  it("leaves out an accused that is a company", () => {
    const draft = createBlankDraft("d-acc2");
    draft.accused[0].type = "institution";
    draft.accused[0].caseParticipantIds = ["a"];
    const { defects } = buildCorrectionDefects(
      corrections({ flags: [defect({ ref: "ACC-2[0]", label: "Full name" })] }),
      draft,
    );
    assert.equal(defects.length, 0);
  });

  it("reads a witness's filed value as the baseline", () => {
    const draft = createBlankDraft("d-wit");
    draft.witnesses[0].designation = "Manager";
    const { defects } = buildCorrectionDefects(
      corrections({ flags: [defect({ ref: "WIT-4[0]", label: "Designation" })] }),
      draft,
    );
    assert.equal(defects[0]?.valueAtReturn, "Manager");
  });
});

describe("hydrateCorrectionDraft", () => {
  it("is stamped with the hydration version, so an older draft is rebuilt", () => {
    const next = hydrateCorrectionDraft(EMPTY_CASE, createBlankDraft("d-ver"), null);
    assert.equal(next.correctionHydration, CORRECTION_HYDRATION_VERSION);
  });

  it("recognises a correction draft by its id", () => {
    assert.equal(isCorrectionDraft({ id: "corr-abc" }), true);
    assert.equal(isCorrectionDraft({ id: "abc" }), false);
  });

  it("returns a draft without throwing on an empty case", () => {
    const draft = createBlankDraft("d3");
    const next = hydrateCorrectionDraft(EMPTY_CASE, draft, null);
    assert.ok(Array.isArray(next.cheques));
    assert.ok(Array.isArray(next.notices));
  });

  it("builds the parties from the case alone, with no blank starter row ahead of them", () => {
    const participant = (
      role: "COMPLAINANT" | "ACCUSED",
      id: string,
      name: string,
      age: number | null,
    ): CaseRead["participants"][number] => ({
      case_participant_id: id,
      person_id: null,
      institution_id: null,
      role,
      ordinal: 1,
      name_at_filing: name,
      gender_at_filing: null,
      age_at_filing: age,
      designation_at_filing: null,
      institution: null,
      disability_status: null,
      permanent_address: null,
      is_party_in_person: false,
      resides_within_jurisdiction: null,
      contact_details_unknown_declared: false,
      party_in_person_affidavit: null,
      additional_details: {},
      updated_at: "2026-12-08T00:00:00Z",
      mobile_numbers: [],
      email_addresses: [],
      addresses: [],
    });
    const read: CaseRead = {
      ...EMPTY_CASE,
      participants: [
        participant("COMPLAINANT", "c-1", "complainant sohan", 22),
        participant("ACCUSED", "a-1", "acc rohan", null),
      ],
    };
    const next = hydrateCorrectionDraft(read, createBlankDraft("d5"), null);
    // Complainant 0 is the real one (a correction on `LIT-5[0]` reads its age), not a blank row.
    assert.equal(next.complainants.length, 1);
    assert.equal(next.complainants[0]?.name, "complainant sohan");
    assert.equal(next.complainants[0]?.age, "22");
    assert.equal(next.accused.length, 1);
    assert.equal(next.accused[0]?.name, "acc rohan");
  });

  it("points the source slots at the scans the case already links", () => {
    const draft = createBlankDraft("d4");
    const read: CaseRead = {
      ...EMPTY_CASE,
      evidence: [
        {
          case_evidence_id: "ev-chq",
          case_document_id: "doc-chq",
          evidence_type: "CHEQUE",
          ordinal: 1,
          evidence_info: { cheque_date: "2026-05-01" },
        },
        {
          case_evidence_id: "ev-memo",
          case_document_id: "doc-memo",
          evidence_type: "RETURN_MEMO",
          ordinal: 1,
          evidence_info: {},
        },
        {
          case_evidence_id: "ev-ldn",
          case_document_id: "doc-ldn",
          evidence_type: "LEGAL_DEMAND_NOTICE",
          ordinal: 1,
          evidence_info: {},
        },
      ],
    };
    const next = hydrateCorrectionDraft(read, draft, null);
    // The scan the autosave reads from the slot is the one the case holds, so a save that
    // changes nothing stays quiet instead of trying to un-link the document (E07029).
    assert.equal(chequeSourceSlot(next, 0, "cheque-front")?.caseDocumentId, "doc-chq");
    assert.equal(chequeSourceSlot(next, 0, "return-memo")?.caseDocumentId, "doc-memo");
    assert.equal(noticeSourceSlot(next, 0, "demand-notice")?.caseDocumentId, "doc-ldn");
  });
});
