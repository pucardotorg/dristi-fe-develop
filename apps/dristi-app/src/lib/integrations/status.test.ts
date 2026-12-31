import assert from "node:assert/strict";
import { test } from "node:test";

import {
  byAttention,
  formatCheckedTime,
  inTrouble,
  lastChecked,
  overallState,
  summarise,
  troubleHeadline,
  workaroundFor,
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

test("the banner lists only services in trouble, worst first", () => {
  assert.deepEqual(
    inTrouble(LIST).map((item) => item.id),
    ["email", "sms"],
  );
  assert.deepEqual(inTrouble(LIST.slice(0, 1)), []);
});

test("a workaround is named only while its route is working", () => {
  const smsUp: IntegrationStatus[] = [
    { id: "email", state: "down", checkedAt: at("01:00") },
    { id: "sms", state: "operational", checkedAt: at("01:00") },
  ];
  assert.equal(workaroundFor("email", smsUp), "otp-by-sms");
  assert.equal(workaroundFor("email", LIST), undefined, "SMS is degraded, so not offered");
  assert.equal(
    workaroundFor("sms", [{ id: "email", state: "operational", checkedAt: at("01:00") }]),
    "otp-by-email",
  );
  assert.equal(workaroundFor("e-sign", []), "sign-on-paper");
  assert.equal(
    workaroundFor("email", smsUp, "password"),
    undefined,
    "court staff sign in with a password, so no OTP route",
  );
  assert.equal(workaroundFor("e-sign", [], "password"), "sign-on-paper");
  assert.equal(workaroundFor("e-payment", smsUp), undefined);
  assert.equal(workaroundFor("icops", smsUp), undefined);
});

test("the banner's headline names one service, or counts several", () => {
  const down = (id: IntegrationStatus["id"]): IntegrationStatus => ({
    id,
    state: "down",
    checkedAt: at("01:00"),
  });
  assert.equal(troubleHeadline([]), undefined);
  assert.deepEqual(troubleHeadline([down("email")]), { kind: "one", item: down("email") });
  assert.deepEqual(troubleHeadline([down("email"), down("sms")]), { kind: "all-down", count: 2 });
  assert.deepEqual(troubleHeadline(inTrouble(LIST)), { kind: "mixed", count: 2 });
});
