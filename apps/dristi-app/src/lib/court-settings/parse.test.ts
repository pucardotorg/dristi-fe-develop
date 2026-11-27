import assert from "node:assert/strict";
import { test } from "node:test";

import { EMPTY_COURT_ACCOUNT_SETTINGS } from "@/lib/employee/court-account-settings";

import { parseCourtAccountSettings } from "./parse";

test("anything but an object reads as the empty defaults", () => {
  assert.deepEqual(parseCourtAccountSettings("nonsense"), EMPTY_COURT_ACCOUNT_SETTINGS);
  assert.deepEqual(parseCourtAccountSettings(null), EMPTY_COURT_ACCOUNT_SETTINGS);
});

test("keeps well-formed requests and reports, and drops malformed ones", () => {
  const parsed = parseCourtAccountSettings({
    signInCourtroom: "Court 2",
    requests: [
      {
        id: "r1",
        kind: "access",
        value: "Court 3",
        reason: "Posted there",
        sentOn: "2026-11-20",
        status: "pending",
      },
      { id: "r2", kind: "access", status: "lost" },
    ],
    reports: [
      {
        reference: "PR-1",
        topic: "orders",
        caseNumber: "",
        details: "Order did not sign",
        sentOn: "2026-11-21",
      },
      { reference: "PR-2", topic: "weather" },
    ],
    dsc: { holder: "A", issuer: "B" },
  });
  assert.equal(parsed.signInCourtroom, "Court 2");
  assert.deepEqual(
    parsed.requests.map((request) => request.id),
    ["r1"],
  );
  assert.deepEqual(
    parsed.reports.map((report) => report.reference),
    ["PR-1"],
  );
  assert.equal(parsed.dsc, undefined);
});
