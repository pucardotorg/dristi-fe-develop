import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { advocateJoinStep, litigantJoinStep } from "./steps";

describe("the join windows' step count", () => {
  it("counts seven steps for an advocate who looks the case up", () => {
    assert.deepEqual(advocateJoinStep("lookup", true), { step: 1, total: 7 });
    assert.deepEqual(advocateJoinStep("pay", true), { step: 7, total: 7 });
  });

  it("starts at the code from a summons link", () => {
    assert.deepEqual(advocateJoinStep("code", false), { step: 1, total: 6 });
    assert.deepEqual(litigantJoinStep("identity", false), { step: 3, total: 3 });
  });

  it("counts the search once a summoned person opens it", () => {
    assert.deepEqual(advocateJoinStep("lookup", false), { step: 1, total: 7 });
  });

  it("keeps the litigants' numbers inside the step before, so the total holds", () => {
    assert.deepEqual(advocateJoinStep("verify", true), advocateJoinStep("role", true));
  });

  it("says nothing on side paths and outcomes", () => {
    for (const stage of ["invited", "switch", "processing", "pending", "paid", "done"]) {
      assert.equal(advocateJoinStep(stage, true), null);
    }
  });
});
