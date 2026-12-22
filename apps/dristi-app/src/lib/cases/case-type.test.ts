import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { COURT_PROFILES } from "@/lib/court/profiles";

import { CASES as TASK_CASES } from "@/lib/tasks/sandbox";

import { caseTypeLabel, caseTypeShort, searchNamesCaseType } from "./case-type";
import { CASES } from "./fixtures";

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

  it("answers a search for the section or the Act, and leaves numbers to case numbers", () => {
    const pss = caseTypeShort("pss25");
    for (const needle of ["pss", "pss act", "s-25", "s-25, pss act"])
      assert.equal(searchNamesCaseType(pss, needle), true, needle);
    for (const needle of ["25", "138", "ps", "act", "ni act"])
      assert.equal(searchNamesCaseType(pss, needle), false, needle);
  });

  it("names no type where the court hears only one", () => {
    const { caseTypes } = COURT_PROFILES.kerala;
    assert.equal(caseTypeLabel({}, caseTypes), null);
    assert.equal(caseTypeLabel({ caseType: "pss25" }, caseTypes), null);
  });

  it("gives a case the same type in the Cases list and on Take action", () => {
    for (const kase of TASK_CASES) {
      const record = CASES.find((entry) => entry.id === `tw-${kase.id}`);
      if (record) assert.equal(record.caseType, kase.caseType, kase.id);
    }
    assert.ok(TASK_CASES.some((kase) => kase.caseType === "pss25"));
  });
});
