import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { correctionSections } from "./correction-sections";
import type { CorrectionDefect, Corrections } from "./data/repository";

function defect(over: Partial<CorrectionDefect>): CorrectionDefect {
  return {
    id: "x",
    ref: "CHQ-1[0]",
    kind: "field",
    label: "L",
    section: "CHQ",
    reason: null,
    note: "",
    answer: null,
    ...over,
  };
}

function corrections(over: Partial<Corrections> = {}): Corrections {
  return { open: true, round: 2, comment: "", flags: [], documentIssues: [], ...over };
}

describe("correctionSections", () => {
  it("groups field defects by section, in the fixed order", () => {
    const sections = correctionSections(
      corrections({
        flags: [
          defect({ id: "1", section: "JUR", label: "Filing date" }),
          defect({ id: "2", section: "CHQ", label: "Date on cheque" }),
          defect({ id: "3", section: "CHQ", label: "Date of return" }),
        ],
      }),
    );
    assert.deepEqual(
      sections.map((s) => s.id),
      ["CHQ", "JUR"],
    );
    assert.equal(sections[0]?.label, "Cheque details");
    assert.equal(sections[0]?.defects.length, 2);
  });

  it("puts every document defect under one Documents group", () => {
    const sections = correctionSections(
      corrections({
        documentIssues: [
          defect({ id: "d1", kind: "document", section: "whatever", label: "Scan" }),
        ],
      }),
    );
    assert.equal(sections.length, 1);
    assert.equal(sections[0]?.id, "DCM");
    assert.equal(sections[0]?.label, "Documents");
  });

  it("falls back to the raw key and label for an unknown section", () => {
    const sections = correctionSections(corrections({ flags: [defect({ section: "XYZ" })] }));
    assert.equal(sections[0]?.id, "XYZ");
    assert.equal(sections[0]?.label, "XYZ");
  });
});
