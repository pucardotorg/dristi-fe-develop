import { test } from "node:test";
import assert from "node:assert/strict";

import {
  addressProblems,
  advocateBarNumber,
  approvalChangeProblems,
  approveApprovalChanges,
  changeStatus,
  hasPendingApprovals,
  pendingChange,
  sendApprovalChange,
  withdrawApprovalChange,
  advocateProfileState,
  approveAdvocateRequest,
  dscExpired,
  EMPTY_ADDRESS,
  EMPTY_CITIZEN_ACCOUNT_SETTINGS,
  emailProblem,
  mobileProblem,
  otpComplete,
  passwordProblems,
  reportReference,
  sampleCertificate,
  sendAdvocateRequest,
  sendReport,
  withdrawAdvocateRequest,
} from "./account";
import {
  ADVOCATE_LINKS,
  ADVOCATE_SECTIONS,
  CLERK_LINKS,
  CLERK_SECTIONS,
  groupsOf,
  LITIGANT_LINKS,
  LITIGANT_SECTIONS,
  settingsSectionFor,
} from "./settings-sections";
import { parseCitizenAccountSettings } from "./store";

const TODAY = "2026-11-20";
const OWNER = { mobile: "9847012345", name: "Anjali Nair", email: "anjali.nair@gmail.com" };
const REQUEST = { barNumber: " K/1234/2020 ", barIdFileName: "bar-id.jpg" };

test("a new mobile number must be a 10-digit Indian mobile, and a different one", () => {
  assert.equal(mobileProblem("12345", "9847012345"), "invalid");
  assert.equal(mobileProblem("5847012345", "9847012345"), "invalid");
  assert.equal(mobileProblem("+91 98470 12345", "9847012345"), "same");
  assert.equal(mobileProblem("98470 54321", "9847012345"), null);
  assert.equal(mobileProblem("9847054321", ""), null);
});

test("an OTP is six digits", () => {
  assert.equal(otpComplete("12345"), false);
  assert.equal(otpComplete("12345a"), false);
  assert.equal(otpComplete("123456"), true);
});

test("an email needs a mailbox and a domain", () => {
  assert.equal(emailProblem("anjali"), "invalid");
  assert.equal(emailProblem("anjali@gmail"), "invalid");
  assert.equal(emailProblem(" Anjali@Gmail.com "), null);
});

test("an address needs every line and a six-digit PIN", () => {
  assert.deepEqual(addressProblems(EMPTY_ADDRESS), ["pin", "line1", "city", "district", "state"]);
  assert.deepEqual(
    addressProblems({
      line1: "TC 14/2201",
      city: "Kollam",
      pin: "69101",
      district: "Kollam",
      state: "Kerala",
    }),
    ["pin"],
  );
  assert.deepEqual(
    addressProblems({
      line1: "TC 14/2201",
      city: "Kollam",
      pin: "691010",
      district: "Kollam",
      state: "Kerala",
    }),
    [],
  );
});

test("an advocate request waits, can be withdrawn, and only one waits at a time", () => {
  const sent = sendAdvocateRequest(EMPTY_CITIZEN_ACCOUNT_SETTINGS, REQUEST, TODAY);
  assert.deepEqual(sent.advocateRequest, {
    barNumber: "K/1234/2020",
    barIdFileName: "bar-id.jpg",
    sentOn: TODAY,
    status: "pending",
  });
  assert.equal(advocateProfileState(sent, false).state, "pending");
  assert.equal(sendAdvocateRequest(sent, { ...REQUEST, barNumber: "K/9/2021" }, TODAY), sent);

  const withdrawn = withdrawAdvocateRequest(sent, "2026-11-21");
  assert.equal(withdrawn.advocateRequest?.status, "withdrawn");
  assert.equal(advocateProfileState(withdrawn, false).state, "none");
  // A withdrawn request does not block a new one.
  assert.equal(sendAdvocateRequest(withdrawn, REQUEST, TODAY).advocateRequest?.status, "pending");
});

test("an approved request dates the advocate profile; an account that had one shows no date", () => {
  const sent = sendAdvocateRequest(EMPTY_CITIZEN_ACCOUNT_SETTINGS, REQUEST, TODAY);
  const approved = approveAdvocateRequest(sent, "2026-11-22");
  assert.deepEqual(advocateProfileState(approved, true), { state: "approved", on: "2026-11-22" });
  assert.deepEqual(advocateProfileState(EMPTY_CITIZEN_ACCOUNT_SETTINGS, true), {
    state: "approved",
    on: undefined,
  });
  assert.equal(
    approveAdvocateRequest(EMPTY_CITIZEN_ACCOUNT_SETTINGS, TODAY).advocateRequest,
    undefined,
  );
});

test("a first password asks for no current one; a change does", () => {
  const ok = { current: "", next: "court-file-77", confirm: "court-file-77" };
  assert.deepEqual(passwordProblems(ok, OWNER, false), []);
  assert.deepEqual(passwordProblems(ok, OWNER, true), ["currentMissing"]);
  assert.deepEqual(passwordProblems({ ...ok, current: "court-file-77" }, OWNER, true), [
    "sameAsCurrent",
  ]);
});

test("a password keeps the person's mobile, name and email out", () => {
  const problems = (next: string) =>
    passwordProblems({ current: "", next, confirm: next }, OWNER, false);
  assert.deepEqual(problems("short"), ["tooShort"]);
  assert.deepEqual(problems("pw-9847012345"), ["hasMobile"]);
  assert.deepEqual(problems("Anjali-2026!"), ["hasName"]);
  assert.deepEqual(problems("anjali.nair-x"), ["hasName", "hasEmail"]);
  assert.deepEqual(
    passwordProblems(
      { current: "", next: "court-file-77", confirm: "court-file-78" },
      OWNER,
      false,
    ),
    ["mismatch"],
  );
});

test("a sample certificate runs two years and expires after its last day", () => {
  const certificate = { ...sampleCertificate("Anjali Nair", TODAY), addedOn: TODAY };
  assert.equal(certificate.validTo, "2028-11-20");
  assert.equal(certificate.holder, "Anjali Nair");
  assert.equal(dscExpired(certificate, "2028-11-20"), false);
  assert.equal(dscExpired(certificate, "2028-11-21"), true);
  assert.equal(sampleCertificate("A", "2028-02-29").validTo, "2030-02-28");
});

test("report references count up within a day", () => {
  assert.equal(reportReference([], TODAY), "PR-20261120-001");
  const first = sendReport(
    EMPTY_CITIZEN_ACCOUNT_SETTINGS,
    { topic: "filing", caseNumber: " ST/847/2026 ", details: " The upload stops. " },
    TODAY,
  );
  assert.equal(first.reference, "PR-20261120-001");
  assert.equal(first.settings.reports[0]?.caseNumber, "ST/847/2026");
  const second = sendReport(
    first.settings,
    { topic: "other", caseNumber: "", details: "x" },
    TODAY,
  );
  assert.equal(second.reference, "PR-20261120-002");
  assert.equal(second.settings.reports[0]?.reference, "PR-20261120-002");
});

test("stored settings keep only what this build reads", () => {
  assert.deepEqual(parseCitizenAccountSettings("nonsense"), EMPTY_CITIZEN_ACCOUNT_SETTINGS);
  const parsed = parseCitizenAccountSettings({
    email: "a@b.in",
    smsUpdates: false,
    officialId: { type: "pan", fileName: "pan.pdf", addedOn: TODAY },
    advocateRequest: { barNumber: "K/1", barIdFileName: "x.jpg", sentOn: TODAY, status: "lost" },
    reports: [{ reference: "PR-1", topic: "nonsense", caseNumber: "", details: "", sentOn: TODAY }],
  });
  assert.equal(parsed.email, "a@b.in");
  assert.equal(parsed.smsUpdates, false);
  assert.equal(parsed.officialId?.type, "pan");
  assert.equal(parsed.advocateRequest, undefined);
  assert.deepEqual(parsed.reports, []);
});

test("a link opens the section asked for when this profile has it, else Profile", () => {
  assert.equal(settingsSectionFor("security", LITIGANT_SECTIONS), "security");
  assert.equal(settingsSectionFor("courtrooms", LITIGANT_SECTIONS), "profile");
  assert.equal(settingsSectionFor(undefined, LITIGANT_SECTIONS), "profile");
  assert.equal(settingsSectionFor("account-type", ADVOCATE_SECTIONS), "profile");
  assert.equal(settingsSectionFor("credentials", ADVOCATE_SECTIONS), "credentials");
  assert.equal(settingsSectionFor("office", LITIGANT_SECTIONS), "profile");
  /* Menu links and the old Legal section are not sections, so their links land on Profile. */
  for (const requested of ["office", "filing", "legal", "help", "support", "terms", "privacy"]) {
    assert.equal(settingsSectionFor(requested, ADVOCATE_SECTIONS), "profile", requested);
  }
});

test("the litigant has no Work group; the advocate and the clerk do", () => {
  assert.deepEqual(groupsOf(LITIGANT_SECTIONS, LITIGANT_LINKS), ["account", "help"]);
  assert.deepEqual(groupsOf(ADVOCATE_SECTIONS, ADVOCATE_LINKS), ["account", "work", "help"]);
  /* Integrations is the Work group's one section; the rest of it is links. */
  assert.deepEqual(groupsOf(ADVOCATE_SECTIONS), ["account", "work", "help"]);
  assert.deepEqual(groupsOf(CLERK_SECTIONS, CLERK_LINKS), ["account", "work", "help"]);
});

test("pages that leave Settings are menu links, each to its own page", () => {
  const where = (links: typeof ADVOCATE_LINKS) => links.map((link) => [link.id, link.href]);
  assert.deepEqual(where(ADVOCATE_LINKS), [
    ["office", "/people"],
    ["filing", "/filings/formats"],
    ["support", "/support"],
    ["terms", "/terms"],
    ["privacy", "/privacy"],
  ]);
  assert.deepEqual(where(LITIGANT_LINKS), [
    ["support", "/support"],
    ["terms", "/terms"],
    ["privacy", "/privacy"],
  ]);
  assert.deepEqual(where(CLERK_LINKS), where(LITIGANT_LINKS));
});

test("a clerk has nothing to sign with and no profile to switch to", () => {
  const ids = CLERK_SECTIONS.map((section) => section.id);
  assert.equal(ids.includes("signature"), false);
  assert.equal(ids.includes("account-type"), false);
  assert.equal(ids.includes("profiles"), false);
  assert.equal(settingsSectionFor("signature", CLERK_SECTIONS), "profile");
  assert.equal(settingsSectionFor("clerk-office", CLERK_SECTIONS), "clerk-office");
});

test("a change for the court must change something, and Bar details need the ID card", () => {
  assert.deepEqual(approvalChangeProblems({ kind: "name", value: " " }, "Anjali Nair"), [
    "valueMissing",
  ]);
  assert.deepEqual(approvalChangeProblems({ kind: "name", value: "anjali nair" }, "Anjali Nair"), [
    "sameValue",
  ]);
  assert.deepEqual(approvalChangeProblems({ kind: "bar-number", value: "K/9/2020" }, "K/1/2012"), [
    "fileMissing",
  ]);
  assert.deepEqual(approvalChangeProblems({ kind: "bar-id", value: "" }, ""), ["fileMissing"]);
  assert.deepEqual(
    approvalChangeProblems({ kind: "bar-id", value: "", fileName: "card.jpg" }, ""),
    [],
  );
});

test("one change waits per group: the name apart from the Bar details", () => {
  const name = sendApprovalChange(
    EMPTY_CITIZEN_ACCOUNT_SETTINGS,
    { kind: "name", value: " Anjali Menon " },
    TODAY,
  );
  assert.equal(pendingChange(name, "name")?.value, "Anjali Menon");
  assert.equal(pendingChange(name, "bar"), undefined);
  assert.equal(sendApprovalChange(name, { kind: "name", value: "Other" }, TODAY), name);

  const both = sendApprovalChange(
    name,
    { kind: "bar-id", value: "ignored", fileName: "card.jpg" },
    TODAY,
  );
  assert.equal(pendingChange(both, "bar")?.value, "");
  assert.equal(
    sendApprovalChange(both, { kind: "bar-number", value: "K/9/2020", fileName: "x.jpg" }, TODAY),
    both,
  );
  assert.equal(changeStatus(both, "bar-number"), undefined);
  assert.equal(changeStatus(both, "bar-id")?.state, "pending");
  assert.equal(hasPendingApprovals(both), true);
});

test("a withdrawn change frees its group; an approved one dates the detail", () => {
  const sent = sendApprovalChange(
    EMPTY_CITIZEN_ACCOUNT_SETTINGS,
    { kind: "bar-number", value: "K/9/2020", fileName: "new-card.jpg" },
    TODAY,
  );
  const id = pendingChange(sent, "bar")?.id ?? "";
  const withdrawn = withdrawApprovalChange(sent, id, "2026-11-21");
  assert.equal(pendingChange(withdrawn, "bar"), undefined);
  assert.equal(hasPendingApprovals(withdrawn), false);

  const approved = approveApprovalChanges(sent, "K/1450/2012", "2026-11-22");
  assert.deepEqual(approved.settings.barDetails, {
    barNumber: "K/9/2020",
    barIdFileName: "new-card.jpg",
    approvedOn: "2026-11-22",
  });
  assert.deepEqual(changeStatus(approved.settings, "bar-number"), {
    state: "changed",
    on: "2026-11-22",
  });
  assert.equal(approved.name, undefined);
  assert.equal(advocateBarNumber(approved.settings, "K/1450/2012"), "K/9/2020");
});

test("a new ID card alone keeps the number; an approved name is handed back", () => {
  const sent = sendApprovalChange(
    sendApprovalChange(
      EMPTY_CITIZEN_ACCOUNT_SETTINGS,
      { kind: "name", value: "Anjali Menon" },
      TODAY,
    ),
    { kind: "bar-id", value: "", fileName: "card-2026.pdf" },
    TODAY,
  );
  const approved = approveApprovalChanges(sent, "K/1450/2012", TODAY);
  assert.equal(approved.name, "Anjali Menon");
  assert.equal(approved.settings.barDetails?.barNumber, "K/1450/2012");
  assert.equal(approved.settings.barDetails?.barIdFileName, "card-2026.pdf");
  assert.equal(hasPendingApprovals(approved.settings), false);
});

test("the Bar number: last approved, else the litigant's approved request, else the account's", () => {
  assert.equal(advocateBarNumber(EMPTY_CITIZEN_ACCOUNT_SETTINGS, "K/1450/2012"), "K/1450/2012");
  const asked = sendAdvocateRequest(EMPTY_CITIZEN_ACCOUNT_SETTINGS, REQUEST, TODAY);
  assert.equal(advocateBarNumber(asked, "K/1450/2012"), "K/1450/2012");
  assert.equal(
    advocateBarNumber(approveAdvocateRequest(asked, TODAY), "K/1450/2012"),
    "K/1234/2020",
  );
});
