/**
 * What a citizen account keeps in its Settings, and the rules for changing it.
 *
 * Pure: every function takes the settings and returns new ones, and anything dated takes
 * `today`, so the rules are testable without a browser. The browser store is `store.ts`.
 *
 * The litigant edits their own details in place. The one change that waits on someone
 * else is an advocate profile: it goes to the court for approval (REG-21–23), shows
 * pending until then, and can be withdrawn.
 */

import { isIndianMobile, toNationalMobile } from "@/lib/auth/mobile";
import { isValidEmail } from "@/lib/cases/witnesses";

import type {
  Address,
  ApprovalChange,
  ApprovalChangeKind,
  AdvocateRequest,
  CitizenAccountSettings,
  DscCertificate,
  ProblemReport,
  ProblemTopic,
} from "./types";

export const EMPTY_CITIZEN_ACCOUNT_SETTINGS: CitizenAccountSettings = Object.freeze({
  /* The court already texts hearing dates and orders to the number signed in with. */
  smsUpdates: true,
  emailUpdates: false,
  changes: [],
  reports: [],
});

/* ---------- Profile ---------- */

export type MobileProblem = "invalid" | "same";

/** What is wrong with a new mobile number, if anything. */
export function mobileProblem(input: string, current: string): MobileProblem | null {
  const next = toNationalMobile(input);
  if (!isIndianMobile(next)) return "invalid";
  if (next === toNationalMobile(current)) return "same";
  return null;
}

export const OTP_LENGTH = 6;

/** The sandbox has no SMS service: any six digits verify. */
export function otpComplete(otp: string): boolean {
  return new RegExp(`^\\d{${OTP_LENGTH}}$`).test(otp);
}

export function emailProblem(input: string): "invalid" | null {
  return isValidEmail(input) ? null : "invalid";
}

export type AddressField = keyof Address;

/** The address fields left blank, or a PIN code that is not six digits. */
export function addressProblems(address: Address): AddressField[] {
  const problems: AddressField[] = [];
  if (!/^\d{6}$/.test(address.pin.trim())) problems.push("pin");
  for (const field of ["line1", "city", "district", "state"] as const) {
    if (!address[field].trim()) problems.push(field);
  }
  return problems;
}

export const EMPTY_ADDRESS: Address = Object.freeze({
  line1: "",
  city: "",
  pin: "",
  district: "",
  state: "",
});

export function trimAddress(address: Address): Address {
  return {
    line1: address.line1.trim(),
    city: address.city.trim(),
    pin: address.pin.trim(),
    district: address.district.trim(),
    state: address.state.trim(),
  };
}

/* ---------- Advocate profile ---------- */

/** Where the advocate profile stands for this account. */
export type AdvocateProfileState =
  | { state: "none" }
  | { state: "pending"; request: AdvocateRequest }
  | { state: "approved"; on?: string };

/**
 * The advocate profile, from the shell's word on whether the account holds one and the
 * request Settings sent. An account that already holds one (it registered as an
 * advocate) has no request to show.
 */
export function advocateProfileState(
  settings: CitizenAccountSettings,
  advocateProfileAvailable: boolean,
): AdvocateProfileState {
  const request = settings.advocateRequest;
  if (advocateProfileAvailable) {
    return {
      state: "approved",
      on: request?.status === "approved" ? request.decidedOn : undefined,
    };
  }
  if (request?.status === "pending") return { state: "pending", request };
  return { state: "none" };
}

export type AdvocateRequestInput = { barNumber: string; barIdFileName: string };

/** Send the request. One at a time: a second waits until the first is settled. */
export function sendAdvocateRequest(
  settings: CitizenAccountSettings,
  input: AdvocateRequestInput,
  today: string,
): CitizenAccountSettings {
  if (settings.advocateRequest?.status === "pending") return settings;
  return {
    ...settings,
    advocateRequest: {
      barNumber: input.barNumber.trim(),
      barIdFileName: input.barIdFileName,
      sentOn: today,
      status: "pending",
    },
  };
}

export function withdrawAdvocateRequest(
  settings: CitizenAccountSettings,
  today: string,
): CitizenAccountSettings {
  const request = settings.advocateRequest;
  if (request?.status !== "pending") return settings;
  return { ...settings, advocateRequest: { ...request, status: "withdrawn", decidedOn: today } };
}

/** The court approves the pending request. The caller grants the profile in the shell. */
export function approveAdvocateRequest(
  settings: CitizenAccountSettings,
  today: string,
): CitizenAccountSettings {
  const request = settings.advocateRequest;
  if (request?.status !== "pending") return settings;
  return { ...settings, advocateRequest: { ...request, status: "approved", decidedOn: today } };
}

/* ---------- Changes the court approves (advocate) ---------- */

/**
 * Changes queue by what they touch: the name on its own, the two Bar details together,
 * since a new number comes with a new ID card. One change waits per group at a time.
 */
export type ApprovalGroup = "name" | "bar";

export function approvalGroup(kind: ApprovalChangeKind): ApprovalGroup {
  return kind === "name" ? "name" : "bar";
}

/** The change in this group still waiting on the court, if any. */
export function pendingChange(
  settings: CitizenAccountSettings,
  group: ApprovalGroup,
): ApprovalChange | undefined {
  return settings.changes.find(
    (change) => change.status === "pending" && approvalGroup(change.kind) === group,
  );
}

/** Where a detail stands: a change waiting for the court, or the day the court last made one. */
export type ChangeStatus =
  { state: "pending"; change: ApprovalChange } | { state: "changed"; on: string };

/** The status to show under one detail: only the changes of its kind. */
export function changeStatus(
  settings: CitizenAccountSettings,
  kind: ApprovalChangeKind,
): ChangeStatus | undefined {
  const pending = settings.changes.find(
    (change) => change.kind === kind && change.status === "pending",
  );
  if (pending) return { state: "pending", change: pending };
  const approved = [...settings.changes]
    .reverse()
    .find((change) => change.kind === kind && change.status === "approved");
  return approved?.decidedOn ? { state: "changed", on: approved.decidedOn } : undefined;
}

export type ApprovalChangeInput = { kind: ApprovalChangeKind; value: string; fileName?: string };

export type ApprovalChangeProblem = "valueMissing" | "sameValue" | "fileMissing";

/**
 * What is wrong with a change before it is sent: a new name or number that is blank or
 * the same as now, or a Bar details change without the ID card that shows it.
 */
export function approvalChangeProblems(
  input: ApprovalChangeInput,
  current: string,
): ApprovalChangeProblem[] {
  const problems: ApprovalChangeProblem[] = [];
  if (input.kind !== "bar-id") {
    const value = input.value.trim();
    if (!value) problems.push("valueMissing");
    else if (value.toLowerCase() === current.trim().toLowerCase()) problems.push("sameValue");
  }
  if (input.kind !== "name" && !input.fileName) problems.push("fileMissing");
  return problems;
}

/** Send a change. A second one in the same group waits until the first is settled. */
export function sendApprovalChange(
  settings: CitizenAccountSettings,
  input: ApprovalChangeInput,
  today: string,
): CitizenAccountSettings {
  if (pendingChange(settings, approvalGroup(input.kind))) return settings;
  const change: ApprovalChange = {
    id: `${input.kind}-${settings.changes.length + 1}`,
    kind: input.kind,
    value: input.kind === "bar-id" ? "" : input.value.trim(),
    ...(input.fileName ? { fileName: input.fileName } : {}),
    sentOn: today,
    status: "pending",
  };
  return { ...settings, changes: [...settings.changes, change] };
}

export function withdrawApprovalChange(
  settings: CitizenAccountSettings,
  id: string,
  today: string,
): CitizenAccountSettings {
  return {
    ...settings,
    changes: settings.changes.map((change) =>
      change.id === id && change.status === "pending"
        ? { ...change, status: "withdrawn", decidedOn: today }
        : change,
    ),
  };
}

/**
 * The court approves every pending change. Bar details take effect in the settings; an
 * approved name is handed back, because the name lives with the shell, not here.
 */
export function approveApprovalChanges(
  settings: CitizenAccountSettings,
  barNumber: string,
  today: string,
): { settings: CitizenAccountSettings; name?: string } {
  let next: CitizenAccountSettings = settings;
  let name: string | undefined;
  for (const change of settings.changes) {
    if (change.status !== "pending") continue;
    if (change.kind === "name") {
      name = change.value;
      continue;
    }
    next = {
      ...next,
      barDetails: {
        barNumber:
          change.kind === "bar-number" ? change.value : (next.barDetails?.barNumber ?? barNumber),
        barIdFileName: change.fileName ?? next.barDetails?.barIdFileName ?? "",
        approvedOn: today,
      },
    };
  }
  return {
    settings: {
      ...next,
      changes: settings.changes.map((change) =>
        change.status === "pending" ? { ...change, status: "approved", decidedOn: today } : change,
      ),
    },
    ...(name ? { name } : {}),
  };
}

/** Whether the sandbox has anything for the court to approve. */
export function hasPendingApprovals(settings: CitizenAccountSettings): boolean {
  return (
    settings.advocateRequest?.status === "pending" ||
    settings.changes.some((change) => change.status === "pending")
  );
}

/**
 * The Bar registration number the advocate profile holds: the last one the court
 * approved, else the one the litigant asked for the profile with, else the account's own
 * (`fallback`, which a registered advocate's account carries).
 */
export function advocateBarNumber(settings: CitizenAccountSettings, fallback: string): string {
  if (settings.barDetails) return settings.barDetails.barNumber;
  if (settings.advocateRequest?.status === "approved") return settings.advocateRequest.barNumber;
  return fallback;
}

/* ---------- Password ---------- */

export const PASSWORD_MIN_LENGTH = 8;

export type PasswordProblem =
  | "currentMissing"
  | "tooShort"
  | "hasMobile"
  | "hasName"
  | "hasEmail"
  | "sameAsCurrent"
  | "mismatch";

export type PasswordInput = { current: string; next: string; confirm: string };

export type PasswordOwner = { mobile: string; name: string; email: string };

/**
 * What is wrong with a new password, every problem at once: eight characters or more,
 * and not the person's mobile number, name or email (REG-40–44). A first password has
 * no current one to ask for: the account signs in with an OTP until then (REG-55).
 */
export function passwordProblems(
  input: PasswordInput,
  owner: PasswordOwner,
  hasPassword: boolean,
): PasswordProblem[] {
  const problems: PasswordProblem[] = [];
  const next = input.next.toLowerCase();
  if (hasPassword && !input.current) problems.push("currentMissing");
  if (input.next.length < PASSWORD_MIN_LENGTH) problems.push("tooShort");
  const mobile = toNationalMobile(owner.mobile);
  if (mobile && input.next.replace(/\D/g, "").includes(mobile)) problems.push("hasMobile");
  const nameParts = owner.name
    .toLowerCase()
    .split(/\s+/)
    .map((part) => part.replace(/[^\p{L}\p{N}]/gu, ""))
    .filter((part) => part.length >= 3);
  if (nameParts.some((part) => next.includes(part))) problems.push("hasName");
  const email = owner.email.trim().toLowerCase();
  const mailbox = email.split("@")[0] ?? "";
  if (email && (next.includes(email) || (mailbox.length >= 3 && next.includes(mailbox)))) {
    problems.push("hasEmail");
  }
  if (hasPassword && input.current && input.next === input.current) problems.push("sameAsCurrent");
  if (input.confirm !== input.next) problems.push("mismatch");
  return problems;
}

/* ---------- DSC ---------- */

/**
 * The certificate a token reports, for the demo: the account holder's name, valid two
 * years from today. A real build reads it from the token through the signing utility.
 */
export function sampleCertificate(holder: string, today: string): Omit<DscCertificate, "addedOn"> {
  const [year, month, day] = today.split("-");
  const serial = `${year}${month}${day}`.split("").reverse().join("").slice(0, 8);
  return {
    holder,
    issuer: "Sample Certifying Authority",
    serial: `DSC-${serial}`,
    /* 29 February has no twin two years on. */
    validTo: `${Number(year) + 2}-${month}-${month === "02" && day === "29" ? "28" : day}`,
  };
}

export function dscExpired(dsc: DscCertificate, today: string): boolean {
  return dsc.validTo < today;
}

/* ---------- Problem reports ---------- */

export const PROBLEM_TOPICS: readonly ProblemTopic[] = [
  "signing-in",
  "filing",
  "payments",
  "hearings",
  "documents",
  "other",
];

export type ReportInput = { topic: ProblemTopic; caseNumber: string; details: string };

/** A reference to quote to the help desk: the day and that day's count, `PR-20261120-001`. */
export function reportReference(reports: readonly ProblemReport[], today: string): string {
  const sameDay = reports.filter((report) => report.sentOn === today).length;
  return `PR-${today.split("-").join("")}-${String(sameDay + 1).padStart(3, "0")}`;
}

export function sendReport(
  settings: CitizenAccountSettings,
  input: ReportInput,
  today: string,
): { settings: CitizenAccountSettings; reference: string } {
  const reference = reportReference(settings.reports, today);
  const report: ProblemReport = {
    reference,
    topic: input.topic,
    caseNumber: input.caseNumber.trim(),
    details: input.details.trim(),
    sentOn: today,
  };
  return { settings: { ...settings, reports: [report, ...settings.reports] }, reference };
}
