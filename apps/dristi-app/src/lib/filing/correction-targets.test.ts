import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createBlankDraft, blankAccused } from "./blank";
import {
  accusedRowForOrdinal,
  explainOnlyTargetForRef,
  fieldTargetForRef,
  parseFieldRef,
} from "./correction-targets";

describe("parseFieldRef", () => {
  it("splits a ref into its field id and 0-based ordinal", () => {
    assert.deepEqual(parseFieldRef("CHQ-1[0]"), { fieldId: "CHQ-1", instance: 0 });
    assert.deepEqual(parseFieldRef("CHQ-9[2]"), { fieldId: "CHQ-9", instance: 2 });
    assert.deepEqual(parseFieldRef("JUR-9"), { fieldId: "JUR-9", instance: 0 });
    // A field with a letter after its number (gender, differently abled) is still a ref.
    assert.deepEqual(parseFieldRef("LIT-5a[0]"), { fieldId: "LIT-5a", instance: 0 });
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

  it("maps the rest of the complainant, and the accused and witness fields that are plain", () => {
    const field = (ref: string) => {
      const t = fieldTargetForRef(ref, "L", "S");
      return t?.kind === "field" ? `${t.step}:${t.field}:${t.instance}` : null;
    };
    assert.equal(field("LIT-4[1]"), "complainant:name:1");
    assert.equal(field("LIT-6[0]"), "complainant:email:0");
    assert.equal(field("LIT-5a[0]"), "complainant:gender:0");
    assert.equal(field("LIT-5b[0]"), "complainant:differentlyAbled:0");
    assert.equal(field("ACC-2[0]"), "accused:name:0");
    assert.equal(field("WIT-1[0]"), "witnesses:fullName:0");
    assert.equal(field("WIT-2[0]"), "witnesses:age:0");
    assert.equal(field("WIT-3[0]"), "witnesses:prove:0");
    assert.equal(field("WIT-4[0]"), "witnesses:designation:0");
  });

  it("has no mapping for what the form cannot correct as a plain field", () => {
    // Mobile (verified by OTP), the toggles, an accused's age and lists of contacts/addresses.
    for (const ref of ["LIT-3[0]", "LIT-1[0]", "LIT-2[0]", "LIT-8[0]", "LIT-10[0]", "ACC-3[0]"]) {
      assert.equal(fieldTargetForRef(ref, "", ""), null, ref);
    }
    for (const ref of ["ACC-6[0]", "ACC-7[0]", "ACC-8[0]", "WIT-5[0]", "WIT-6[0]", "WIT-7[0]"]) {
      assert.equal(fieldTargetForRef(ref, "", ""), null, ref);
    }
    for (const ref of ["ADV-2[0]", "ADV-3[0]", "ADV-4[0]"]) {
      assert.equal(fieldTargetForRef(ref, "", ""), null, ref);
    }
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

describe("accusedRowForOrdinal", () => {
  function accusedDraft() {
    const d = createBlankDraft("d-acc");
    // A company with two people summoned for it, then two individuals.
    d.accused = [blankAccused(), blankAccused(), blankAccused()];
    d.accused[0].type = "institution";
    d.accused[0].caseParticipantIds = ["a", "b"];
    d.accused[1].type = "individual";
    d.accused[1].caseParticipantIds = ["c"];
    d.accused[2].type = "individual";
    d.accused[2].caseParticipantIds = ["d"];
    return d;
  }

  it("counts accused people across the rows, not rows", () => {
    const d = accusedDraft();
    assert.equal(accusedRowForOrdinal(d, 2), 1);
    assert.equal(accusedRowForOrdinal(d, 3), 2);
  });

  it("is undefined for a person of a company, and for an index no row holds", () => {
    const d = accusedDraft();
    assert.equal(accusedRowForOrdinal(d, 0), undefined);
    assert.equal(accusedRowForOrdinal(d, 1), undefined);
    assert.equal(accusedRowForOrdinal(d, 9), undefined);
  });
});

describe("explainOnlyTargetForRef", () => {
  it("points at the step of the backend's section, not of the ref", () => {
    const step = (ref: string, section: string) => {
      const target = explainOnlyTargetForRef(ref, "L", section);
      return target?.kind === "field" ? target.step : null;
    };
    assert.equal(step("LIT-3[0]", "LIT"), "complainant");
    assert.equal(step("ADV-2[0]", "ADV"), "advocate");
    assert.equal(step("PRY-4[0]", "AFF"), "affidavit");
    assert.equal(step("PRY-2[0]", "PRY"), "adr-prayer");
    assert.equal(step("JUR-12", "JUR"), "jurisdiction");
  });

  it("is marked explain-only and carries the officer's label", () => {
    assert.deepEqual(explainOnlyTargetForRef("WIT-5[2]", "Mobile number", "WIT"), {
      kind: "field",
      step: "witnesses",
      instance: 2,
      field: "WIT-5",
      label: "Mobile number",
      sectionLabel: "WIT",
      explainOnly: true,
    });
  });

  it("is null for a ref or a section it does not know", () => {
    assert.equal(explainOnlyTargetForRef("junk", "L", "LIT"), null);
    assert.equal(explainOnlyTargetForRef("LIT-3[0]", "L", "ZZZ"), null);
  });
});
