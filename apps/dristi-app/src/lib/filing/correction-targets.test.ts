import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { fieldTargetForRef, parseFieldRef } from "./correction-targets";

describe("parseFieldRef", () => {
  it("splits a ref into its field id and 0-based ordinal", () => {
    assert.deepEqual(parseFieldRef("CHQ-1[0]"), { fieldId: "CHQ-1", instance: 0 });
    assert.deepEqual(parseFieldRef("CHQ-9[2]"), { fieldId: "CHQ-9", instance: 2 });
    assert.deepEqual(parseFieldRef("JUR-9"), { fieldId: "JUR-9", instance: 0 });
    // A PRD field id may end in a letter: a party's CIN or PAN.
    assert.deepEqual(parseFieldRef("LIT-18a[1]"), { fieldId: "LIT-18a", instance: 1 });
    assert.equal(parseFieldRef("not a ref"), null);
  });
});

describe("fieldTargetForRef", () => {
  it("maps the cheque, memo, notice and jurisdiction fields the form can render", () => {
    assert.deepEqual(fieldTargetForRef("CHQ-1[0]", "Date on cheque", "Cheque 1"), {
      kind: "field",
      step: "cheque",
      instance: 0,
      field: "dateOnCheque",
      label: "Date on cheque",
      sectionLabel: "Cheque 1",
    });
    assert.deepEqual(fieldTargetForRef("CHQ-9[1]", "Date of return", "Cheque 2"), {
      kind: "field",
      step: "cheque",
      instance: 1,
      field: "returnDate",
      label: "Date of return",
      sectionLabel: "Cheque 2",
    });
    const ldn = fieldTargetForRef("LDN-2[0]", "Dispatch", "Notice");
    assert.equal(ldn?.kind === "field" && ldn.field, "dispatchDate");
    const jur = fieldTargetForRef("JUR-9", "Cause", "Jurisdiction");
    assert.equal(jur?.kind === "field" && jur.field, "causeDate");
  });

  it("is null for fields the form has no control for, and for non-refs", () => {
    assert.equal(fieldTargetForRef("LDN-6[0]", "Delivery", "Notice"), null); // no form field
    assert.equal(fieldTargetForRef("JUR-11", "Delay", "Jurisdiction"), null); // derived
    assert.equal(fieldTargetForRef("ZZZ-9[0]", "", ""), null);
    assert.equal(fieldTargetForRef("junk", "", ""), null);
  });
});
