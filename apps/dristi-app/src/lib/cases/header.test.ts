import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { caseNumberPoint, closingStage } from "./header";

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

describe("caseNumberPoint", () => {
  it("reads the lifecycle point from a Kerala number's format", () => {
    assert.equal(caseNumberPoint("KL-KLKM-001842-2026"), "filing");
    assert.equal(caseNumberPoint("CMP/1842/2026"), "registration");
    assert.equal(caseNumberPoint("ST 412/2026"), "cognizance");
    assert.equal(caseNumberPoint("ST/6/2025"), "cognizance");
    assert.equal(caseNumberPoint("LP/29/2025"), "long-pending");
  });

  it("leaves any other format unnamed", () => {
    assert.equal(caseNumberPoint("eCC/7/2026"), undefined);
    assert.equal(caseNumberPoint("STAR-1"), undefined);
  });
});
