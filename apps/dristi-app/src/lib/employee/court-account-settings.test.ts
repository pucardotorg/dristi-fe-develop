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

test("a request waits as pending, one of each kind at a time", () => {
  const once = sendRequest(
    empty,
    { kind: "profile", field: "name", value: " Uddipan K ", reason: "Spelling" },
    "2026-11-20",
  );
  const request = pendingRequest(once, "profile");
  assert.equal(request?.value, "Uddipan K");
  assert.equal(request?.sentOn, "2026-11-20");
  const twice = sendRequest(
    once,
    { kind: "profile", field: "name", value: "Other", reason: "" },
    "2026-11-21",
  );
  assert.equal(twice, once);
  const access = sendRequest(
    once,
    { kind: "access", value: "Add JMFC Court 2", reason: "" },
    "2026-11-21",
  );
  assert.ok(pendingRequest(access, "access"));
  assert.equal(access.requests.length, 2);
});

test("withdrawing settles a request without changing the profile", () => {
  const sent = sendRequest(
    empty,
    { kind: "profile", field: "name", value: "Uddipan K", reason: "" },
    "2026-11-20",
  );
  const id = sent.requests[0].id;
  const withdrawn = withdrawRequest(sent, id, "2026-11-21");
  assert.equal(pendingRequest(withdrawn, "profile"), undefined);
  assert.equal(withdrawn.requests[0].status, "withdrawn");
  assert.equal(withdrawn.name, undefined);
  /* A new request can follow. */
  assert.ok(
    pendingRequest(
      sendRequest(
        withdrawn,
        { kind: "profile", field: "name", value: "X", reason: "" },
        "2026-11-21",
      ),
      "profile",
    ),
  );
});

test("approval applies a profile change and settles every pending request", () => {
  let settings = sendRequest(
    empty,
    { kind: "profile", field: "designation", value: "Reader", reason: "" },
    "2026-11-20",
  );
  settings = sendRequest(
    settings,
    { kind: "access", value: "Add Court 2", reason: "" },
    "2026-11-20",
  );
  assert.equal(hasPendingRequests(settings), true);
  const approved = approveRequests(settings, "2026-11-22");
  assert.equal(approved.designation, "Reader");
  assert.equal(approved.name, undefined);
  assert.equal(hasPendingRequests(approved), false);
  assert.deepEqual(requestStatus(approved, "access"), { state: "changed", on: "2026-11-22" });
});

test("a profile detail shows its own pending change, then the day it changed", () => {
  const sent = sendRequest(
    empty,
    { kind: "profile", field: "name", value: "Uddipan K", reason: "Spelling" },
    "2026-11-20",
  );
  assert.equal(requestStatus(sent, "profile", "name")?.state, "pending");
  assert.equal(requestStatus(sent, "profile", "designation"), undefined);
  const approved = approveRequests(sent, "2026-11-22");
  assert.deepEqual(requestStatus(approved, "profile", "name"), {
    state: "changed",
    on: "2026-11-22",
  });
  assert.equal(requestStatus(approved, "profile", "designation"), undefined);
  const withdrawn = withdrawRequest(sent, sent.requests[0].id, "2026-11-21");
  assert.equal(requestStatus(withdrawn, "profile", "name"), undefined);
  /* Courtrooms and roles take any request of their kind. */
  const access = sendRequest(
    empty,
    { kind: "access", value: "Add Court 2", reason: "" },
    "2026-11-20",
  );
  assert.equal(requestStatus(access, "access")?.state, "pending");
  assert.equal(requestStatus(access, "profile", "name"), undefined);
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
