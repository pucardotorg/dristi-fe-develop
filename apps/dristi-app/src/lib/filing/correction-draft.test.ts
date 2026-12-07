import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createBlankDraft } from "./blank";
import { buildCorrectionDefects, hydrateCorrectionDraft } from "./correction-draft";
import type { CaseRead } from "./data/cases-api";
import type { Corrections, CorrectionDefect } from "./data/repository";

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
    const defects = buildCorrectionDefects(
      corrections({
        flags: [
          defect({ ref: "CHQ-1[0]", label: "Date on cheque", section: "Cheque 1", note: "wrong" }),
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
  });

  it("leaves out documents and fields the form has no control for", () => {
    const draft = createBlankDraft("d2");
    const defects = buildCorrectionDefects(
      corrections({
        flags: [defect({ ref: "LDN-6[0]", label: "Delivery" })], // no form field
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
});
