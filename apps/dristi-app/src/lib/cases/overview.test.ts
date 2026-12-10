import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { CASES, FIXTURE_TODAY } from "./fixtures";
import { courtOverviewTasks } from "./overview";

const NOW = new Date(`${FIXTURE_TODAY}T23:59:59`).getTime();

function caseById(id: string) {
  const record = CASES.find((item) => item.id === id);
  assert.ok(record, id);
  return record;
}

describe("Court tasks on Overview", () => {
  it("come from the open case, not one pair on every case", () => {
    const lists = CASES.map((record) =>
      courtOverviewTasks(record, NOW)
        .map((task) => task.id)
        .join("|"),
    );
    assert.ok(new Set(lists).size > 2);
  });

  it("list review, decide and sign tasks, application tasks with a due date", () => {
    const tasks = courtOverviewTasks(caseById("c-1001"), NOW);
    const titles = new Set(tasks.map((task) => task.title));
    assert.ok(titles.has("caseOverview_reviewApplication"));
    assert.ok(titles.has("caseOverview_decideApplication"));
    assert.ok(titles.has("caseOverview_signTheOrder"));
    for (const task of tasks) {
      if (task.title !== "caseOverview_signTheOrder") assert.ok(task.due, task.id);
    }
  });

  it("are empty on a case with nothing waiting for the court", () => {
    assert.equal(courtOverviewTasks(caseById("c-1003"), NOW).length, 0);
  });
});
