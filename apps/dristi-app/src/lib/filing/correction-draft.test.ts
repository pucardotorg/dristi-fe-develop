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
    answered: false,
    answerKind: null,
    directAnswers: ["explained"],
    autoMarkedBy: null,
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

  it("leaves out documents and fields the form has no control for, and lists them", () => {
    const draft = createBlankDraft("d2");
    const { defects, unshown } = buildCorrectionDefects(
      corrections({
        flags: [
          defect({ id: "f-ldn", ref: "LDN-6[0]", label: "Delivery" }), // no form field
          defect({ id: "f-acc", ref: "ACC-2[1]", label: "Full name" }), // a party field
          defect({ id: "f-oath", ref: "oath-1", kind: "oath", label: "Oath" }),
        ],
        documentIssues: [defect({ id: "f-doc", ref: "doc-1", kind: "document", label: "Scan" })],
      }),
      draft,
    );
    assert.equal(defects.length, 0);
    // The backend refuses a resubmit while any of these is unanswered (E09022), so the
    // screen keeps them to name when it is refused.
    assert.deepEqual(
      unshown.map((item) => item.id),
      ["f-ldn", "f-acc", "f-oath", "f-doc"],
    );
  });

  it("opens a flag already kept as filed as kept, with its explanation", () => {
    const draft = createBlankDraft("d5");
    draft.cheques[0].amount = "50000";
    const { defects } = buildCorrectionDefects(
      corrections({
        flags: [
          defect({
            id: "flag-kept",
            ref: "CHQ-3[0]",
            answered: true,
            answerKind: "explained",
            answer: "The amount matches the cheque.",
          }),
          // Kept once, then unanswered again: opens without a resolution.
          defect({ id: "flag-reopened", ref: "CHQ-1[0]" }),
        ],
      }),
      draft,
    );
    assert.equal(defects[0]?.resolution?.how, "kept");
    assert.equal(defects[0]?.resolution?.reason, "The amount matches the cheque.");
    assert.equal(defects[0]?.resolution?.value, "50000");
    assert.equal(defects[1]?.resolution, undefined);
  });
});

describe("hydrateCorrectionDraft", () => {
  it("returns a draft without throwing on an empty case", () => {
    const draft = createBlankDraft("d3");
    const next = hydrateCorrectionDraft(EMPTY_CASE, draft, null);
    assert.ok(Array.isArray(next.cheques));
    assert.ok(Array.isArray(next.notices));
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
