import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  clearJoinReturn,
  currentJoinHandoff,
  pendingJoinReturn,
  returnFromJoinHandoff,
  startJoinHandoff,
} from "./handoff";

const HANDOFF = {
  kind: "poa",
  mode: "summons",
  code: "472905",
  from: "/advocate?token=demo",
} as const;

describe("join handoff across the profile switch", () => {
  it("carries the case code, role and start page to the litigant side", () => {
    startJoinHandoff(HANDOFF);
    assert.deepEqual(currentJoinHandoff(), HANDOFF);
  });

  it("hands back to the page the advocate started on, with the reason", () => {
    startJoinHandoff(HANDOFF);
    assert.equal(returnFromJoinHandoff("back"), "/advocate?token=demo");
    assert.equal(currentJoinHandoff(), null);
    assert.deepEqual(pendingJoinReturn(), { ...HANDOFF, reason: "back" });
    clearJoinReturn();
    assert.equal(pendingJoinReturn(), null);
  });

  it("lands on the advocate home when the visit no longer holds the handoff", () => {
    returnFromJoinHandoff("leave");
    assert.equal(returnFromJoinHandoff("leave"), "/advocate");
    assert.equal(pendingJoinReturn(), null);
  });

  it("drops a stale return when a new handoff starts", () => {
    startJoinHandoff(HANDOFF);
    returnFromJoinHandoff("leave");
    startJoinHandoff({ ...HANDOFF, kind: "self" });
    assert.equal(pendingJoinReturn(), null);
  });
});
