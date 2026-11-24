import assert from "node:assert/strict";
import { test } from "node:test";

import {
  approveRequests,
  dscExpired,
  EMPTY_COURT_ACCOUNT_SETTINGS,
  hasPendingRequests,
  passwordProblems,
  pendingRequest,
  reportReference,
  requestStatus,
  sampleCertificate,
  sendReport,
  sendRequest,
  signInCourtroomFor,
  withdrawRequest,
} from "./court-account-settings";

const ACCOUNT = { username: "uddipanBenchClerk", name: "Uddipan" };
const empty = EMPTY_COURT_ACCOUNT_SETTINGS;

test("a request waits as pending, one at a time", () => {
  const once = sendRequest(
    empty,
    { kind: "access", value: " Add JMFC Court 2 ", reason: "Covering leave" },
    "2026-11-20",
  );
  const request = pendingRequest(once, "access");
  assert.equal(request?.value, "Add JMFC Court 2");
  assert.equal(request?.sentOn, "2026-11-20");
  const twice = sendRequest(once, { kind: "access", value: "Other", reason: "" }, "2026-11-21");
  assert.equal(twice, once);
});

test("withdrawing settles a request, and a new one can follow", () => {
  const sent = sendRequest(
    empty,
    { kind: "access", value: "Add Court 2", reason: "" },
    "2026-11-20",
  );
  const withdrawn = withdrawRequest(sent, sent.requests[0].id, "2026-11-21");
  assert.equal(pendingRequest(withdrawn, "access"), undefined);
  assert.equal(withdrawn.requests[0].status, "withdrawn");
  assert.equal(requestStatus(withdrawn, "access"), undefined);
  assert.ok(
    pendingRequest(
      sendRequest(withdrawn, { kind: "access", value: "X", reason: "" }, "2026-11-21"),
      "access",
    ),
  );
});

test("approval settles every pending request and shows the day it changed", () => {
  const sent = sendRequest(
    empty,
    { kind: "access", value: "Add Court 2", reason: "" },
    "2026-11-20",
  );
  assert.equal(requestStatus(sent, "access")?.state, "pending");
  assert.equal(hasPendingRequests(sent), true);
  const approved = approveRequests(sent, "2026-11-22");
  assert.equal(hasPendingRequests(approved), false);
  assert.deepEqual(requestStatus(approved, "access"), { state: "changed", on: "2026-11-22" });
});

test("password rules list every problem at once", () => {
  assert.deepEqual(
    passwordProblems({ current: "", next: "short", confirm: "other" }, ACCOUNT).sort(),
    ["currentMissing", "mismatch", "tooShort"],
  );
  assert.deepEqual(
    passwordProblems(
      { current: "old-pass", next: "uddipan2026!", confirm: "uddipan2026!" },
      ACCOUNT,
    ),
    ["hasName"],
  );
  assert.ok(
    passwordProblems(
      { current: "x", next: "myUDDIPANbenchclerk1", confirm: "myUDDIPANbenchclerk1" },
      ACCOUNT,
    ).includes("hasUsername"),
  );
  assert.deepEqual(
    passwordProblems(
      { current: "Kollam#2026", next: "Kollam#2026", confirm: "Kollam#2026" },
      ACCOUNT,
    ),
    ["sameAsCurrent"],
  );
  assert.deepEqual(
    passwordProblems({ current: "old", next: "Kollam#2026", confirm: "Kollam#2026" }, ACCOUNT),
    [],
  );
});

test("a sample DSC is valid for two years, and expires after", () => {
  const cert = sampleCertificate("Uddipan", "2026-11-20");
  assert.equal(cert.validTo, "2028-11-20");
  assert.equal(cert.holder, "Uddipan");
  const dsc = { ...cert, addedOn: "2026-11-20" };
  assert.equal(dscExpired(dsc, "2028-11-20"), false);
  assert.equal(dscExpired(dsc, "2028-11-21"), true);
  assert.equal(sampleCertificate("A", "2028-02-29").validTo, "2030-02-28");
});

test("report references count within the day", () => {
  assert.equal(reportReference([], "2026-11-20"), "PR-20261120-001");
  const first = sendReport(
    empty,
    { topic: "orders", caseNumber: " ", details: " The order did not save " },
    "2026-11-20",
  );
  assert.equal(first.reference, "PR-20261120-001");
  assert.equal(first.settings.reports[0].details, "The order did not save");
  const second = sendReport(
    first.settings,
    { topic: "other", caseNumber: "", details: "x" },
    "2026-11-20",
  );
  assert.equal(second.reference, "PR-20261120-002");
  assert.equal(second.settings.reports[0].reference, "PR-20261120-002");
  assert.equal(reportReference(second.settings.reports, "2026-11-21"), "PR-20261121-001");
});

test("sign-in opens on the saved room while the account still has it", () => {
  const rooms = [
    { name: "JMFC Court 1", district: "Kollam" },
    { name: "JMFC Court 3", district: "Kollam" },
  ];
  assert.equal(signInCourtroomFor(empty, rooms)?.name, "JMFC Court 1");
  assert.equal(
    signInCourtroomFor({ ...empty, signInCourtroom: "JMFC Court 3" }, rooms)?.name,
    "JMFC Court 3",
  );
  assert.equal(
    signInCourtroomFor({ ...empty, signInCourtroom: "JMFC Court 9" }, rooms)?.name,
    "JMFC Court 1",
  );
  assert.equal(signInCourtroomFor(empty, []), undefined);
});
