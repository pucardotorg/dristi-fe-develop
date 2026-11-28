import { test } from "node:test";
import assert from "node:assert/strict";

import {
  addressProblems,
  advocateBarNumber,
  approveDetailsChanges,
  detailsChangeProblems,
  detailsChangeStatus,
  detailsDiff,
  hasPendingApprovals,
  pendingDetailsChange,
  sendDetailsChange,
  withdrawDetailsChange,
  advocateProfileState,
  approveAdvocateRequest,
  dscExpired,
  EMPTY_ADDRESS,
  EMPTY_CITIZEN_ACCOUNT_SETTINGS,
  emailProblem,
  applyOwnDetails,
  ownDetailsChanges,
  ownDetailsProblems,
  otpComplete,
  newPasswordProblems,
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
  litigantSections,
  settingsSectionFor,
} from "./settings-sections";
import { parseCitizenAccountSettings } from "./parse";

const TODAY = "2026-11-20";
const EMPTY = EMPTY_CITIZEN_ACCOUNT_SETTINGS;
const OWNER = { mobile: "9847012345", name: "Anjali Nair", email: "anjali.nair@gmail.com" };
const REQUEST = { barNumber: " K/1234/2020 ", barIdFileName: "bar-id.jpg" };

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

test("a new password follows registration's rules, every one listed, no current password", () => {
  const problems = (next: string, confirm = next, common?: ReadonlySet<string>) =>
    newPasswordProblems({ next, confirm }, OWNER, common);
  assert.deepEqual(problems("court-file-77"), { failing: [], mismatch: false });
  assert.deepEqual(problems("short").failing, ["length"]);
  assert.deepEqual(problems("1234567").failing, ["length", "numeric"]);
  assert.deepEqual(problems("9847012345").failing, ["mobile", "numeric"]);
  assert.deepEqual(problems("anjalinair").failing, ["name", "email"]);
  assert.deepEqual(problems("letmein-now", "letmein-now", new Set(["letmein-now"])).failing, [
    "common",
  ]);
  assert.equal(problems("court-file-77", "court-file-78").mismatch, true);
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
  /* Bar details moved into Profile; an old link to them lands there. */
  assert.equal(settingsSectionFor("credentials", ADVOCATE_SECTIONS), "profile");
  /* Switching profile moved to the rail's account menu; an old link lands on Profile. */
  assert.equal(settingsSectionFor("profiles", ADVOCATE_SECTIONS), "profile");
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
  assert.equal(settingsSectionFor("signature", CLERK_SECTIONS), "profile");
  assert.equal(settingsSectionFor("clerk-office", CLERK_SECTIONS), "clerk-office");
});

test("account details change together: what differs from now, in one request", () => {
  const current = { name: "Anjali Nair", barNumber: "K/1450/2012" };
  assert.deepEqual(detailsDiff({ name: " anjali nair ", barNumber: "K/1450/2012" }, current), {});
  assert.deepEqual(
    detailsDiff(
      { name: "Anjali R. Nair", barNumber: "K/9/2020", barIdFileName: "id.pdf" },
      current,
    ),
    { name: "Anjali R. Nair", barNumber: "K/9/2020", barIdFileName: "id.pdf" },
  );
  assert.deepEqual(detailsChangeProblems({ name: " ", barNumber: "" }, current), [
    "nameMissing",
    "barNumberMissing",
  ]);
  /* A new number needs the ID card that shows it; a new card alone needs nothing more. */
  assert.deepEqual(detailsChangeProblems({ name: "Anjali Nair", barNumber: "K/9/2020" }, current), [
    "fileMissing",
  ]);
  assert.deepEqual(
    detailsChangeProblems(
      { name: "Anjali Nair", barNumber: "K/1450/2012", barIdFileName: "a.pdf" },
      current,
    ),
    [],
  );
});

test("one request waits at a time, and withdrawing frees the way", () => {
  const current = { name: "Anjali Nair", barNumber: "K/1450/2012" };
  const sent = sendDetailsChange(
    EMPTY,
    { name: "Anjali R. Nair", barNumber: "K/1450/2012", barIdFileName: "id.pdf" },
    current,
    TODAY,
  );
  const waiting = pendingDetailsChange(sent);
  assert.deepEqual(
    { name: waiting?.name, barNumber: waiting?.barNumber, file: waiting?.barIdFileName },
    { name: "Anjali R. Nair", barNumber: undefined, file: "id.pdf" },
  );
  assert.equal(detailsChangeStatus(sent)?.state, "pending");
  assert.equal(
    sendDetailsChange(sent, { name: "Other", barNumber: "K/1450/2012" }, current, TODAY),
    sent,
  );
  /* Nothing changed: nothing is sent. */
  assert.equal(sendDetailsChange(EMPTY, { ...current }, current, TODAY), EMPTY);
  const withdrawn = withdrawDetailsChange(sent, waiting?.id ?? "", "2026-11-26");
  assert.equal(pendingDetailsChange(withdrawn), undefined);
  assert.equal(detailsChangeStatus(withdrawn), undefined);
});

test("approval applies the Bar details and hands back the name", () => {
  const current = { name: "Anjali Nair", barNumber: "K/1450/2012" };
  const sent = sendDetailsChange(
    EMPTY,
    { name: "Anjali R. Nair", barNumber: "K/9/2020", barIdFileName: "new.pdf" },
    current,
    TODAY,
  );
  assert.equal(hasPendingApprovals(sent), true);
  const approved = approveDetailsChanges(sent, "K/1450/2012", "2026-11-27");
  assert.equal(hasPendingApprovals(approved.settings), false);
  assert.equal(approved.name, "Anjali R. Nair");
  assert.deepEqual(approved.settings.barDetails, {
    barNumber: "K/9/2020",
    barIdFileName: "new.pdf",
    approvedOn: "2026-11-27",
  });
  assert.deepEqual(detailsChangeStatus(approved.settings), { state: "changed", on: "2026-11-27" });
  /* A name alone leaves the Bar details as they were. */
  const nameOnly = approveDetailsChanges(
    sendDetailsChange(EMPTY, { name: "A. Nair", barNumber: "K/1450/2012" }, current, TODAY),
    "K/1450/2012",
    TODAY,
  );
  assert.equal(nameOnly.settings.barDetails, undefined);
  assert.equal(nameOnly.name, "A. Nair");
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

test("own details: what stops a save, and an address on file is not cleared", () => {
  const current = { name: "Anjali Nair", email: "" };
  const address = {
    line1: "12 MG Road",
    city: "Kochi",
    pin: "682001",
    district: "Ernakulam",
    state: "Kerala",
  };
  assert.deepEqual(ownDetailsProblems({ name: " ", email: "nope" }, current).fields, [
    "nameMissing",
    "emailInvalid",
  ]);
  /* An empty address is fine while there is none; blanking one on file is not. */
  assert.deepEqual(
    ownDetailsProblems({ name: "A", email: "", address: EMPTY_ADDRESS }, current).address,
    [],
  );
  assert.equal(
    ownDetailsProblems({ name: "A", email: "", address: EMPTY_ADDRESS }, { ...current, address })
      .address.length,
    5,
  );
  /* A new document needs its kind; a new kind needs its document. */
  assert.deepEqual(
    ownDetailsProblems({ name: "A", email: "", idType: "", idFileName: "id.pdf" }, current).fields,
    ["idTypeMissing"],
  );
  assert.deepEqual(
    ownDetailsProblems({ name: "A", email: "", idType: "aadhaar" }, { ...current, idType: "pan" })
      .fields,
    ["idFileMissing"],
  );
  assert.deepEqual(
    ownDetailsProblems({ name: "A", email: "", idType: "pan" }, { ...current, idType: "pan" })
      .fields,
    [],
  );
});

test("own details: only what changed is applied, all at once", () => {
  const current = { name: "Anjali Nair", email: "a@b.in" };
  const address = {
    line1: " 12 MG Road ",
    city: "Kochi",
    pin: "682001",
    district: "Ernakulam",
    state: "Kerala",
  };
  const input = {
    name: " anjali nair ",
    email: "A@B.in",
    address,
    idType: "pan" as const,
    idFileName: "pan.pdf",
  };
  assert.deepEqual(ownDetailsChanges(input, current), {
    name: false,
    email: false,
    address: true,
    id: true,
  });
  const next = applyOwnDetails(EMPTY, input, current, "2026-11-25");
  assert.equal(next.email, undefined);
  assert.equal(next.address?.line1, "12 MG Road");
  assert.deepEqual(next.officialId, { type: "pan", fileName: "pan.pdf", addedOn: "2026-11-25" });
  assert.deepEqual(
    ownDetailsChanges({ name: "Anjali Nair", email: "a@b.in", address: EMPTY_ADDRESS }, current),
    { name: false, email: false, address: false, id: false },
  );
});

test("Account type goes once the account holds an advocate profile: the picker switches", () => {
  assert.equal(litigantSections(false), LITIGANT_SECTIONS);
  const both = litigantSections(true).map((section) => section.id);
  assert.equal(both.includes("account-type"), false);
  assert.equal(both.includes("profile"), true);
  /* An old link to it lands on Profile. */
  assert.equal(settingsSectionFor("account-type", litigantSections(true)), "profile");
});

test("templates are a Settings section for the advocate and the clerk, not a link out", () => {
  assert.equal(settingsSectionFor("templates", ADVOCATE_SECTIONS), "templates");
  assert.equal(settingsSectionFor("templates", CLERK_SECTIONS), "templates");
  assert.equal(settingsSectionFor("templates", LITIGANT_SECTIONS), "profile");
  assert.equal(
    ADVOCATE_LINKS.some((link) => link.href.includes("formats")),
    false,
  );
});
