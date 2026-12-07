import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { editTargetFor, editValue } from "./correction-edit";
import type { CaseRead } from "./data/cases-api";
import type { CorrectionDefect } from "./data/repository";

function defect(over: Partial<CorrectionDefect>): CorrectionDefect {
  return {
    id: "x",
    ref: "",
    kind: "field",
    label: "L",
    section: "CHQ",
    reason: null,
    note: "",
    answer: null,
    ...over,
  };
}

const CASE: CaseRead = {
  participants: [],
  representations: [],
  poa_mandates: [],
  evidence: [
    {
      case_evidence_id: "ev-cheque-1",
      case_document_id: null,
      evidence_type: "CHEQUE",
      ordinal: 1,
      evidence_info: { cheque_date: "2026-05-14", amount: 240000 },
    },
    {
      case_evidence_id: "ev-memo-1",
      case_document_id: null,
      evidence_type: "RETURN_MEMO",
      ordinal: 1,
      evidence_info: { return_date: "2026-06-01" },
    },
  ],
  details: { jurisdiction_limitation: { cause_of_action_date: "2026-06-10" } },
  affidavit: null,
};

describe("editTargetFor", () => {
  it("maps a cheque-date field ref to its evidence row, key and current value", () => {
    const target = editTargetFor(defect({ ref: "CHQ-1[0]" }), CASE);
    assert.deepEqual(target, {
      kind: "evidence",
      caseEvidenceId: "ev-cheque-1",
      key: "cheque_date",
      control: "date",
      value: "2026-05-14",
      evidenceInfo: { cheque_date: "2026-05-14", amount: 240000 },
    });
  });

  it("maps a cheque amount to an amount control, the return date to the memo row", () => {
    assert.equal(editTargetFor(defect({ ref: "CHQ-3[0]" }), CASE).kind, "evidence");
    const amount = editTargetFor(defect({ ref: "CHQ-3[0]" }), CASE);
    assert.equal(amount.kind === "evidence" && amount.control, "amount");
    const ret = editTargetFor(defect({ ref: "CHQ-9[0]" }), CASE);
    assert.equal(ret.kind === "evidence" && ret.caseEvidenceId, "ev-memo-1");
  });

  it("maps the jurisdiction cause-of-action ref to the details section", () => {
    const target = editTargetFor(defect({ ref: "JUR-9" }), CASE);
    assert.deepEqual(target, {
      kind: "details",
      section: "jurisdiction_limitation",
      key: "cause_of_action_date",
      control: "date",
      value: "2026-06-10",
      data: { cause_of_action_date: "2026-06-10" },
    });
  });

  it("maps a document defect to its document id", () => {
    const target = editTargetFor(defect({ kind: "document", ref: "doc-9" }), CASE);
    assert.deepEqual(target, { kind: "document", caseDocumentId: "doc-9" });
  });

  it("is 'none' for a derived field, an unknown ref, or no loaded case", () => {
    assert.equal(editTargetFor(defect({ ref: "JUR-10" }), CASE).kind, "none"); // filing date
    assert.equal(editTargetFor(defect({ ref: "ZZZ-1[0]" }), CASE).kind, "none");
    assert.equal(editTargetFor(defect({ ref: "CHQ-1[0]" }), null).kind, "none");
    assert.equal(editTargetFor(defect({ kind: "document", ref: "" }), CASE).kind, "none");
  });
});

describe("editValue", () => {
  it("sends an amount as a number and a date as a string", () => {
    assert.equal(editValue("amount", "1850"), 1850);
    assert.equal(editValue("date", "2026-06-02"), "2026-06-02");
    assert.equal(editValue("text", "x"), "x");
  });
});
