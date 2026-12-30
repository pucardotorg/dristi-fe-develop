import assert from "node:assert/strict";
import { test } from "node:test";

import { readSessionValue } from "./demo-session";
import { settleCaseTask } from "./settled-tasks";

test("a settled task is kept once, beside the ones before it", () => {
  settleCaseTask("t-1");
  settleCaseTask("t-2");
  settleCaseTask("t-1");
  assert.equal(readSessionValue("settled-case-tasks"), "t-1,t-2");
});
