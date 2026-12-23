import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { adoptCaseTypeColumn, canonicalOrder, DEFAULT_TOGGLEABLE_VISIBLE } from "./table-columns";

describe("the Case type column", () => {
  it("joins a choice saved before it existed, beside the number", () => {
    const savedOrder = ["caseNumber", "stage", "caseName"];
    const next = adoptCaseTypeColumn(savedOrder, {
      visible: ["stage"],
      order: canonicalOrder(savedOrder),
    });
    assert.deepEqual(next.order.slice(0, 4), ["caseNumber", "caseType", "stage", "caseName"]);
    assert.deepEqual(next.visible, ["caseType", "stage"]);
  });

  it("stays hidden for a person who hid it", () => {
    const order = canonicalOrder([]);
    const stored = { visible: DEFAULT_TOGGLEABLE_VISIBLE.filter((id) => id !== "caseType"), order };
    assert.equal(adoptCaseTypeColumn(order, stored), stored);
  });
});
