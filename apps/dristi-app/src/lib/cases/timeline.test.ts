import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { CASES } from "./fixtures";
import { caseTimelineModel } from "./timeline";

const NOW = new Date("2026-12-31T23:59:59").getTime();

function labels(caseType?: "s138" | "pss25"): string[] {
  const featured = CASES.find((record) => record.id === "c-1001");
  assert.ok(featured, "the featured case is in the fixtures");
  return caseTimelineModel(featured, NOW, caseType).days.flatMap((day) =>
    day.events.map((event) => event.label),
  );
}

describe("case timeline wording by case type", () => {
  it("names the cheque for a Section 138 case", () => {
    const events = labels("s138");
    assert.ok(events.includes("casesTimeline_chequeDishonoured"));
    assert.ok(events.includes("casesTimeline_chequeReturnMemoReceived"));
  });

  it("names the debit for a PSS case, never the cheque", () => {
    const events = labels("pss25");
    assert.ok(events.includes("casesTimeline_debitDishonoured"));
    assert.ok(events.includes("casesTimeline_returnMemoReceived"));
    assert.ok(!events.some((label) => label.toLowerCase().includes("cheque")));
  });

  it("reads the record's own type when none is given", () => {
    assert.deepEqual(labels(), labels("s138"));
  });
});
