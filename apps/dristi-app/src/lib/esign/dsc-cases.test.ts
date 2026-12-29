import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { dscActions, SANDBOX_DSC_SCENARIOS, type DscOutcome } from "./dsc-cases";

const OUTCOMES: DscOutcome[] = [
  "slow",
  "cert",
  "wrong",
  "expired",
  "refused",
  "verify",
  "save",
  "changed",
];

describe("dscActions", () => {
  it("never offers Aadhaar where the backend doesn't", () => {
    for (const outcome of OUTCOMES) {
      const actions = dscActions(outcome, false);
      assert.ok(actions.length > 0, outcome);
      assert.equal(actions.includes("aadhaar"), false, outcome);
    }
  });

  it("leads with Aadhaar for a DSC that will be refused every time", () => {
    for (const outcome of ["cert", "expired", "refused"] as const) {
      assert.equal(dscActions(outcome, true).at(-1), "aadhaar");
    }
  });

  it("doesn't offer trying again with an expired or unlicensed DSC", () => {
    for (const outcome of ["expired", "refused"] as const) {
      assert.deepEqual(dscActions(outcome, true), ["later", "aadhaar"]);
      assert.deepEqual(dscActions(outcome, false), ["later"]);
    }
  });

  it("asks only for the save when the signature is already made", () => {
    assert.deepEqual(dscActions("save", true), ["close-unsaved", "save-again"]);
  });
});

it("the sandbox can show every outcome", () => {
  for (const outcome of OUTCOMES) assert.ok(SANDBOX_DSC_SCENARIOS.includes(outcome), outcome);
});
