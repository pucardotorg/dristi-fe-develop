import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { CASES } from "./fixtures";
import {
  ACTIVE_STAGES,
  DISPOSED_OUTCOMES,
  isBeforeRegistration,
  outcomeLabel,
  prdStage,
  stageLabel,
} from "./types";

describe("case stages follow the lifecycle PRD", () => {
  it("lists the 17 primary stages in the PRD's order", () => {
    assert.equal(ACTIVE_STAGES.length, 17);
    assert.equal(ACTIVE_STAGES[0]?.label, "Filing");
    assert.equal(ACTIVE_STAGES[15]?.label, "Moved to Long Pending Register");
    assert.equal(ACTIVE_STAGES[16]?.label, "Consigned to Record Room");
  });

  it("reads the seven older values as their PRD stage", () => {
    assert.equal(prdStage("cognizance"), "pending-cognizance");
    assert.equal(prdStage("summons"), "pending-appearance");
    assert.equal(prdStage("appearance"), "bail-and-plea");
    assert.equal(prdStage("evidence"), "complainant-evidence");
    assert.equal(prdStage("judgment"), "pending-judgement");
    assert.equal(stageLabel("evidence"), "Complainant Evidence");
  });

  it("knows a case has no number before registration", () => {
    assert.equal(isBeforeRegistration("scrutiny"), true);
    assert.equal(isBeforeRegistration("pending-registration"), true);
    assert.equal(isBeforeRegistration("pending-cognizance"), false);
    assert.equal(isBeforeRegistration("cognizance"), false);
  });

  it("names outcomes as LCY-13 does, Compounded now Settled", () => {
    assert.deepEqual(
      DISPOSED_OUTCOMES.map((outcome) => outcome.label),
      ["Convicted", "Acquitted", "Dismissed", "Withdrawn", "Settled", "Transferred", "Abated"],
    );
    assert.equal(outcomeLabel("compounded"), "Settled");
  });

  it("puts every long pending demo case in that stage", () => {
    for (const record of CASES.filter((item) => item.longPending)) {
      assert.equal(record.stage, "long-pending-register", record.id);
    }
  });
});
