import assert from "node:assert/strict";
import { test } from "node:test";

import { SUMMONS_FACTS, SUMMONS_FACTS_PSS } from "../content";
import { SandboxSummonsRepository } from "./sandbox";

test("the summons sandbox returns the demo case", async () => {
  const repo = new SandboxSummonsRepository();
  assert.deepEqual(await repo.getSummons(), SUMMONS_FACTS);
  assert.deepEqual(await repo.getSummons("demo"), SUMMONS_FACTS);
  assert.deepEqual(await repo.getSummons("demo-848"), SUMMONS_FACTS_PSS);
});
