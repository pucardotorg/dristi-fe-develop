import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { adjournmentGaps, answerAdjourned, chooseReasons, EMPTY_ADJOURNMENT } from "./adjournment";

describe("adjournment", () => {
  it("starts unanswered, and the answer is the gap", () => {
    assert.equal(EMPTY_ADJOURNMENT.adjourned, undefined);
    assert.deepEqual(adjournmentGaps(EMPTY_ADJOURNMENT), ["answer"]);
  });

  it("ticks the auto-filled reason on the first Yes", () => {
    const yes = answerAdjourned(EMPTY_ADJOURNMENT, true);
    assert.deepEqual(yes.reasons, ["process-update"]);
    assert.deepEqual(yes.autoFilled, ["process-update"]);
    assert.deepEqual(adjournmentGaps(yes), []);
  });

  it("ticks nothing on No, and No is a complete answer", () => {
    const no = answerAdjourned(EMPTY_ADJOURNMENT, false);
    assert.deepEqual(no.reasons, []);
    assert.deepEqual(adjournmentGaps(no), []);
  });

  it("keeps the chosen reasons when the answer goes No and back to Yes", () => {
    const yes = chooseReasons(answerAdjourned(EMPTY_ADJOURNMENT, true), ["accused-absent"]);
    const again = answerAdjourned(answerAdjourned(yes, false), true);
    assert.deepEqual(again.reasons, ["accused-absent"]);
  });

  it("does not tick the auto-filled reason again once it was removed", () => {
    const cleared = chooseReasons(answerAdjourned(EMPTY_ADJOURNMENT, true), []);
    const again = answerAdjourned(answerAdjourned(cleared, false), true);
    assert.deepEqual(again.reasons, []);
  });

  it("keeps the reasons in the list's order", () => {
    const chosen = chooseReasons(EMPTY_ADJOURNMENT, ["other", "witness-absent", "process-update"]);
    assert.deepEqual(chosen.reasons, ["process-update", "witness-absent", "other"]);
  });

  it("needs details when Other is chosen", () => {
    const other = chooseReasons(answerAdjourned(EMPTY_ADJOURNMENT, true), ["other"]);
    assert.deepEqual(adjournmentGaps(other), ["details"]);
    assert.deepEqual(adjournmentGaps({ ...other, details: "Counsel bereaved" }), []);
  });

  it("does not need details for Other once the answer is No", () => {
    const other = chooseReasons(answerAdjourned(EMPTY_ADJOURNMENT, true), ["other"]);
    assert.deepEqual(adjournmentGaps(answerAdjourned(other, false)), []);
  });
});
