import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { threadUpdatedOn } from "../employee/grouped-case-history";
import { caseUpdateLines, rebaseCaseUpdates } from "./case-updates";
import { CASES, FIXTURE_TODAY } from "./fixtures";
import { caseOverviewModel } from "./overview";

const NOW = new Date(`${FIXTURE_TODAY}T23:59:59`).getTime();

describe("Overview case updates", () => {
  for (const record of CASES) {
    const { updates } = caseOverviewModel(record, NOW);
    const orders = updates.filter((row) => row.kind === "order");

    it(`${record.id}: ends at the last order, and marks only that one`, () => {
      const marked = orders.filter((row) => row.last);
      if (orders.length === 0) {
        assert.equal(marked.length, 0);
        return;
      }
      assert.equal(orders.length, 1);
      assert.equal(marked.length, 1);
      assert.equal(updates.at(-1), marked[0]);
    });

    it(`${record.id}: newest first, nothing after today`, () => {
      const days = updates.map((row) => (row.kind === "thread" ? threadUpdatedOn(row) : row.on));
      assert.deepEqual(days, days.toSorted().toReversed());
      assert.ok(days.every((day) => day <= FIXTURE_TODAY));
    });
  }

  it("differs from case to case", () => {
    const lists = CASES.map((record) =>
      caseOverviewModel(record, NOW)
        .updates.map((row) => row.label)
        .join("|"),
    );
    assert.ok(new Set(lists).size > 1);
  });

  it("groups an application's events into one thread", () => {
    const threads = CASES.flatMap((record) => caseOverviewModel(record, NOW).updates).filter(
      (row) => row.kind === "thread" && row.entity === "Application",
    );
    assert.ok(threads.some((row) => row.kind === "thread" && row.steps.length > 1));
  });

  it("shows a case's processes as threads", () => {
    const record = CASES.find((item) => item.id === "c-1001");
    assert.ok(record);
    const all = caseOverviewModel(record, NOW).updates;
    const processes = all.filter((row) => row.kind === "thread" && row.entity === "Process");
    for (const row of processes) {
      assert.ok(row.kind === "thread" && row.steps.every((step) => step.on <= FIXTURE_TODAY));
    }
  });

  it("moves the court's links under /employee", () => {
    const record = CASES[0];
    assert.ok(record);
    const rows = rebaseCaseUpdates(caseOverviewModel(record, NOW).updates, "court");
    for (const row of rows) {
      if (row.href) assert.ok(row.href.startsWith("/employee/cases/"), row.href);
    }
  });

  it("gives the advocate one line per update, the last order marked once", () => {
    for (const record of CASES) {
      const { updates } = caseOverviewModel(record, NOW);
      const lines = caseUpdateLines(updates);
      assert.equal(lines.length, updates.length);
      const hasOrder = updates.some((row) => row.kind === "order");
      assert.equal(lines.filter((line) => line.last).length, hasOrder ? 1 : 0);
      if (hasOrder) assert.equal(lines.at(-1)?.last, true);
    }
  });
});
