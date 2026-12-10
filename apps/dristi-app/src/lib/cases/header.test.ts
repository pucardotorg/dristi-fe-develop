import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { closingStage } from "./header";

describe("closingStage", () => {
  it("puts a case decided by judgement in Post-Judgement", () => {
    assert.equal(closingStage("convicted"), "post-judgement");
    assert.equal(closingStage("acquitted"), "post-judgement");
  });

  it("puts a case that ended without judgement in Post-Disposal", () => {
    assert.equal(closingStage("dismissed"), "post-disposal");
    assert.equal(closingStage("withdrawn"), "post-disposal");
    assert.equal(closingStage("compounded"), "post-disposal");
  });
});
