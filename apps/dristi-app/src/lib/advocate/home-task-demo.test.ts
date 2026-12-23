import assert from "node:assert/strict";
import { test } from "node:test";

import { tasksForCourt } from "@/lib/tasks/court-tasks";
import { verbFor } from "@/lib/tasks/permissions";
import { DEFAULT_USER_ID } from "@/lib/tasks/sandbox";

import { busyDay, homeDay } from "./home-demo";
import { homeDayForCourt, takeActionTaskOf } from "./home-task-demo";

const open = (court: "kerala" | "gujarat") =>
  homeDayForCourt(busyDay(homeDay()), court).tasks.filter((t) => !t.completions?.length);

test("every Home to-do opens on the verb its button shows", () => {
  for (const home of open("kerala")) {
    const { task, case: kase } = takeActionTaskOf(home);
    if (home.expiresOn) continue;
    assert.equal(verbFor(DEFAULT_USER_ID, task, kase), home.verb, home.title);
    assert.notEqual(kase.stNumber, "", home.caseTitle);
    if (home.kind === "pay") assert.ok(task.amountPaise && task.feeHead, home.title);
  }
});

test("each row is a task of its own", () => {
  const ids = open("kerala").map((t) => takeActionTaskOf(t).task.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("Gujarat keeps the day's size and drops process fees, as Take action does", () => {
  const rows = open("gujarat");
  assert.equal(rows.length, open("kerala").length);
  const tasks = rows.map((t) => takeActionTaskOf(t).task);
  assert.equal(tasksForCourt(tasks, "gujarat").length, tasks.length);
});

test("a case Take action holds is the same case, with its type", () => {
  const fee = open("kerala").find((t) => t.id === "process-fee");
  assert.ok(fee);
  assert.equal(takeActionTaskOf(fee).case.id, "c-88");
  assert.equal(takeActionTaskOf(fee).case.caseType, "pss25");
});
