import assert from "node:assert/strict";
import { test } from "node:test";

import { DEMO_SUMMONS_CASE, DEMO_SUMMONS_CASE_PSS } from "../fixtures";
import { SandboxOnboardingRepository } from "./sandbox";

test("any summons token opens the demo case", async () => {
  const repo = new SandboxOnboardingRepository();
  assert.deepEqual(await repo.getSummonsCase("demo"), DEMO_SUMMONS_CASE);
  assert.deepEqual(await repo.getSummonsCase("another-token"), DEMO_SUMMONS_CASE);
  assert.deepEqual(await repo.getSummonsCase("demo-848"), DEMO_SUMMONS_CASE_PSS);
});
