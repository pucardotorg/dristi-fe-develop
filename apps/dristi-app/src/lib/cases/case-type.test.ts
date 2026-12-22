import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { COURT_PROFILES } from "@/lib/court/profiles";

import { caseTypeLabel, caseTypeShort } from "./case-type";

describe("case type (PSS-01, PSS-02)", () => {
  it("names each type by its short title", () => {
    assert.equal(caseTypeShort("s138"), "S-138, NI Act");
    assert.equal(caseTypeShort("pss25"), "S-25, PSS Act");
  });

  it("offers PSS in Gujarat and Punjab & Haryana, not Kerala (PSS-04)", () => {
    assert.deepEqual(COURT_PROFILES.kerala.caseTypes, ["s138"]);
    assert.deepEqual(COURT_PROFILES.gujarat.caseTypes, ["s138", "pss25"]);
    assert.deepEqual(COURT_PROFILES["punjab-haryana"].caseTypes, ["s138", "pss25"]);
  });

  it("reads a record without a type as a Section 138 case", () => {
    const { caseTypes } = COURT_PROFILES.gujarat;
    assert.equal(caseTypeLabel({}, caseTypes), "S-138, NI Act");
    assert.equal(caseTypeLabel({ caseType: "pss25" }, caseTypes), "S-25, PSS Act");
  });

  it("names no type where the court hears only one", () => {
    const { caseTypes } = COURT_PROFILES.kerala;
    assert.equal(caseTypeLabel({}, caseTypes), null);
    assert.equal(caseTypeLabel({ caseType: "pss25" }, caseTypes), null);
  });
});
