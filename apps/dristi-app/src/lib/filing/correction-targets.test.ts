import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { fieldTargetForRef, parseFieldRef } from "./correction-targets";

describe("parseFieldRef", () => {
  it("splits a ref into its field id and 0-based ordinal", () => {
    assert.deepEqual(parseFieldRef("CHQ-1[0]"), { fieldId: "CHQ-1", instance: 0 });
    assert.deepEqual(parseFieldRef("CHQ-9[2]"), { fieldId: "CHQ-9", instance: 2 });
    assert.deepEqual(parseFieldRef("JUR-9"), { fieldId: "JUR-9", instance: 0 });
    assert.equal(parseFieldRef("not a ref"), null);
  });
});

describe("fieldTargetForRef", () => {
  it("maps the litigant, cheque and notice fields the form can edit", () => {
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
    const ldnDispatch = fieldTargetForRef("LDN-2[0]", "Dispatch", "Notice");
    assert.equal(ldnDispatch?.kind === "field" && ldnDispatch.field, "dispatchDate");
    const ldnDelivery = fieldTargetForRef("LDN-6[0]", "Delivery", "Notice");
    assert.equal(ldnDelivery?.kind === "field" && ldnDelivery.field, "deliveryDate");
    const age = fieldTargetForRef("LIT-5[0]", "Age", "Complainant 1");
    assert.equal(age?.kind === "field" && age.field, "age");
    const address = fieldTargetForRef("LIT-9[0]", "Residential address", "Complainant 1");
    assert.equal(address?.kind === "field" && address.field, "res");
  });

  it("is null for the derived dates and for fields the form has no control for", () => {
    // Cause of action / filing date / delay are auto-computed and read-only, not corrected.
    assert.equal(fieldTargetForRef("JUR-9", "Cause of action", "Jurisdiction"), null);
    assert.equal(fieldTargetForRef("JUR-10", "Filing date", "Jurisdiction"), null);
    assert.equal(fieldTargetForRef("JUR-11", "Delay", "Jurisdiction"), null);
    assert.equal(fieldTargetForRef("ZZZ-9[0]", "", ""), null);
    assert.equal(fieldTargetForRef("junk", "", ""), null);
  });
});
