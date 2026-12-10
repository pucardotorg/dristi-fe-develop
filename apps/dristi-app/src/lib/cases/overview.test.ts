import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { CASES, FIXTURE_TODAY } from "./fixtures";
import { caseOverviewModel } from "./overview";

const NOW = new Date(`${FIXTURE_TODAY}T23:59:59`).getTime();

describe("Overview case updates", () => {
  for (const record of CASES) {
    const { updates } = caseOverviewModel(record, NOW);
    const orders = updates.filter((update) => update.category === "Orders");

    it(`${record.id}: ends at the last order, and marks only that one`, () => {
      const marked = updates.filter((update) => update.lastOrder);
      if (orders.length === 0) {
        assert.equal(marked.length, 0);
        return;
      }
      assert.equal(orders.length, 1);
      assert.equal(marked.length, 1);
      assert.equal(updates.at(-1), marked[0]);
      assert.equal(marked[0]?.category, "Orders");
    });
  }

  it("is not capped at three updates", () => {
    const longest = Math.max(
      ...CASES.map((record) => caseOverviewModel(record, NOW).updates.length),
    );
    assert.ok(longest > 3);
  });
});
