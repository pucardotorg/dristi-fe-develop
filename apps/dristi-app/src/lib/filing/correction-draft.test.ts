import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createBlankDraft } from "./blank";
import { buildCorrectionDefects, hydrateCorrectionDraft } from "./correction-draft";
import type { CaseRead } from "./data/cases-api";
import type { Corrections, CorrectionDefect } from "./data/repository";
import { chequeSourceSlot, noticeSourceSlot } from "./selectors";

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

describe("hydrateCorrectionDraft", () => {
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
