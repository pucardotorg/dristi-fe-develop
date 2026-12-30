import { test } from "node:test";
import assert from "node:assert/strict";

import {
  forgetsAttemptOnClose,
  outcomeOfFinish,
  outcomeOnArrival,
  paperReasonAfter,
  parseEsignOutcome,
  ownAttemptInCooldown,
  reopensAt,
  retriesSameAttempt,
  startedSince,
} from "./esign-outcome";

test("reads only the outcomes Sign knows from ?esign=", () => {
  assert.equal(parseEsignOutcome("signed"), "signed");
  assert.equal(parseEsignOutcome("failed"), "failed");
  assert.equal(parseEsignOutcome("not-recorded"), "not-recorded");
  assert.equal(parseEsignOutcome("whatever"), null);
  assert.equal(parseEsignOutcome(null), null);
});

test("turns the landing route's result into Sign's outcome", () => {
  assert.equal(outcomeOfFinish({ kind: "signed", draftId: "d" }), "signed");
  assert.equal(outcomeOfFinish({ kind: "pending", draftId: "d" }), "pending");
  assert.equal(outcomeOfFinish({ kind: "failed", draftId: "d", reason: "declined" }), "failed");
  assert.equal(outcomeOfFinish({ kind: "failed", draftId: "d", reason: "expired" }), "expired");
  assert.equal(
    outcomeOfFinish({ kind: "failed", draftId: "d", reason: "not-recorded" }),
    "not-recorded",
  );
});

test("an attempt still open on arrival is one the person left unfinished", () => {
  assert.equal(outcomeOnArrival("SIGNING"), "unfinished");
  assert.equal(outcomeOnArrival("PENDING"), "unfinished");
  assert.equal(outcomeOnArrival("FAILURE"), "failed");
  assert.equal(outcomeOnArrival("EXPIRED"), "expired");
  assert.equal(outcomeOnArrival("SUCCESS"), "finish");
});

test("starts paper on the reason the outcome points to, and on none when it says nothing", () => {
  assert.equal(paperReasonAfter("expired"), "otp-not-received");
  assert.equal(paperReasonAfter("pending"), "server-not-responding");
  assert.equal(paperReasonAfter("not-recorded"), "server-not-responding");
  assert.equal(paperReasonAfter("failed"), null);
  assert.equal(paperReasonAfter("unfinished"), null);
});

test("retries a failed or expired attempt; one left by Back starts a new one", () => {
  assert.equal(retriesSameAttempt("failed"), true);
  assert.equal(retriesSameAttempt("expired"), true);
  // Left by the browser's Back: C-DAC sends no callback, so it stays PENDING and _retry refuses it.
  assert.equal(retriesSameAttempt("unfinished"), false);
});

test("after Back, Aadhaar e-sign reopens once the attempt is 30 seconds old, not at its expiry", () => {
  const attempt = {
    transactionId: "t1",
    startedAt: "2026-12-11T10:00:00.000Z",
    expiresAt: "2026-12-11T10:15:00.000Z",
  };
  const soon = new Date("2026-12-11T10:00:10.000Z");
  assert.deepEqual(reopensAt("unfinished", attempt, soon), new Date("2026-12-11T10:00:30.000Z"));
  // Past the wait, or another outcome: a new attempt can start now.
  assert.equal(reopensAt("unfinished", attempt, new Date("2026-12-11T10:00:30.000Z")), null);
  assert.equal(reopensAt("unfinished", attempt, new Date("2026-12-11T10:05:00.000Z")), null);
  assert.equal(reopensAt("failed", attempt, soon), null);
  assert.equal(reopensAt("expired", attempt, soon), null);
  // Unreadable, or nothing remembered: no wait; the backend decides.
  assert.equal(reopensAt("unfinished", { ...attempt, startedAt: "soon" }, soon), null);
  assert.equal(reopensAt("unfinished", null, soon), null);
});

test("an attempt started after the page opened is on its way to C-DAC, not back", () => {
  const openedAt = new Date("2026-12-11T10:00:00.000Z");
  const attempt = (startedAt: string) => ({ transactionId: "t1", startedAt });
  assert.equal(startedSince(attempt("2026-12-11T10:00:05.000Z"), openedAt), true);
  assert.equal(startedSince(attempt("2026-12-11T10:00:00.000Z"), openedAt), true);
  // Remembered from before: the person came back without finishing.
  assert.equal(startedSince(attempt("2026-12-11T09:58:00.000Z"), openedAt), false);
  assert.equal(startedSince(attempt("soon"), openedAt), false);
  assert.equal(startedSince(null, openedAt), false);
});

test("a refusal inside this browser's own 30-second cooldown is its own attempt, not someone else's", () => {
  const attempt = {
    transactionId: "t-1",
    startedAt: "2026-12-11T10:00:00.000Z",
    expiresAt: "2026-12-11T10:15:00.000Z",
  };
  assert.equal(ownAttemptInCooldown(attempt, new Date("2026-12-11T10:00:20.000Z")), true);
  assert.equal(ownAttemptInCooldown(attempt, new Date("2026-12-11T10:00:30.000Z")), false);
  assert.equal(ownAttemptInCooldown(null, new Date("2026-12-11T10:00:20.000Z")), false);
});

test("closing the outcome keeps an attempt left by Back until its 30 seconds are up", () => {
  const attempt = {
    transactionId: "t-1",
    startedAt: "2026-12-11T10:00:00.000Z",
    expiresAt: "2026-12-11T10:15:00.000Z",
  };
  const soon = new Date("2026-12-11T10:00:20.000Z");
  // Kept: a press within the cooldown is refused for it, and it shows that refusal is theirs.
  assert.equal(forgetsAttemptOnClose("unfinished", attempt, soon), false);
  assert.equal(
    forgetsAttemptOnClose("unfinished", attempt, new Date("2026-12-11T10:00:30.000Z")),
    true,
  );
  // A failed or expired attempt holds nothing open, so it goes at once.
  assert.equal(forgetsAttemptOnClose("failed", attempt, soon), true);
  assert.equal(forgetsAttemptOnClose("expired", attempt, soon), true);
  assert.equal(forgetsAttemptOnClose("unfinished", null, soon), true);
});
