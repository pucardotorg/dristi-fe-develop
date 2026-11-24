import assert from "node:assert/strict";
import { test } from "node:test";

import {
  byAttention,
  formatCheckedTime,
  lastChecked,
  overallState,
  summarise,
  type IntegrationStatus,
} from "./status";

const at = (time: string) => `2026-11-25T${time}:00+05:30`;
const LIST: IntegrationStatus[] = [
  { id: "e-payment", state: "operational", checkedAt: at("01:00") },
  { id: "sms", state: "degraded", checkedAt: at("01:05") },
  { id: "email", state: "down", checkedAt: at("00:55") },
];

test("problems come first: down, then degraded, then operational", () => {
  assert.deepEqual(
    byAttention(LIST).map((item) => item.id),
    ["email", "sms", "e-payment"],
  );
  assert.equal(LIST[0].id, "e-payment", "the list itself is left as it was");
});

test("the summary counts each state, and the worst one names the whole list", () => {
  const summary = summarise(LIST);
  assert.deepEqual(summary, { total: 3, operational: 1, degraded: 1, down: 1 });
  assert.equal(overallState(summary), "down");
  assert.equal(overallState(summarise(LIST.slice(0, 2))), "degraded");
  assert.equal(overallState(summarise(LIST.slice(0, 1))), "operational");
});

test("the last check is the latest one, shown in IST", () => {
  assert.equal(lastChecked(LIST), at("01:05"));
  assert.equal(lastChecked([]), undefined);
  assert.equal(formatCheckedTime(at("01:00")), "1:00 AM");
  assert.equal(formatCheckedTime("2026-11-24T19:30:00Z"), "1:00 AM");
});
