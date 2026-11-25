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

import { toNationalMobile } from "@/lib/auth/mobile";
import { isValidEmail } from "@/lib/cases/witnesses";

import type {
  Address,
  AccountDetailsChange,
  AdvocateRequest,
  CitizenAccountSettings,
  DscCertificate,
  OfficialIdType,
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

/* ---------- Edit account details (litigant and clerk) ---------- */

/**
 * What the litigant's or the clerk's Edit account details window holds. Address and ID
 * are left out for the clerk, whose Profile has neither. Nothing here waits for anyone:
 * it all saves at once.
 */
export type OwnDetailsInput = {
  name: string;
  email: string;
  address?: Address;
  idType?: OfficialIdType | "";
  /** A new ID document chosen in the window. */
  idFileName?: string;
};

export type OwnDetails = {
  name: string;
  email: string;
  address?: Address;
  idType?: OfficialIdType;
};

export type OwnDetailsProblem = "nameMissing" | "emailInvalid" | "idTypeMissing" | "idFileMissing";

export type OwnDetailsProblems = {
  fields: OwnDetailsProblem[];
  address: AddressField[];
};

function isBlankAddress(address: Address): boolean {
  return Object.values(address).every((value) => !value.trim());
}

/**
 * What stops the window saving. An address may stay empty if there was none, but one on
 * file is not cleared by blanking it. A new ID document needs its kind, and a new kind
 * needs the document that shows it.
 */
export function ownDetailsProblems(
  input: OwnDetailsInput,
  current: OwnDetails,
): OwnDetailsProblems {
  const fields: OwnDetailsProblem[] = [];
  if (!input.name.trim()) fields.push("nameMissing");
  if (input.email.trim() && emailProblem(input.email.trim())) fields.push("emailInvalid");
  if (input.idFileName && !input.idType) fields.push("idTypeMissing");
  if (input.idType && input.idType !== current.idType && !input.idFileName) {
    fields.push("idFileMissing");
  }
  const address =
    input.address && (current.address || !isBlankAddress(input.address))
      ? addressProblems(input.address)
      : [];
  return { fields, address };
}

/** Which of the details differ from those on file: names and emails ignore case and spaces. */
export function ownDetailsChanges(
  input: OwnDetailsInput,
  current: OwnDetails,
): { name: boolean; email: boolean; address: boolean; id: boolean } {
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const address = input.address ? trimAddress(input.address) : undefined;
  return {
    name: !same(input.name, current.name),
    email: !same(input.email, current.email),
    address:
      address !== undefined &&
      !isBlankAddress(address) &&
      JSON.stringify(address) !==
        JSON.stringify(current.address ? trimAddress(current.address) : undefined),
    id: Boolean(input.idType && input.idFileName),
  };
}

/** The Settings with the window's email, address and ID applied; the name lives with the shell. */
export function applyOwnDetails(
  settings: CitizenAccountSettings,
  input: OwnDetailsInput,
  current: OwnDetails,
  today: string,
): CitizenAccountSettings {
  const changed = ownDetailsChanges(input, current);
  let next = settings;
  if (changed.email) next = { ...next, email: input.email.trim() };
  if (changed.address && input.address) next = { ...next, address: trimAddress(input.address) };
  if (changed.id && input.idType && input.idFileName) {
    next = {
      ...next,
      officialId: { type: input.idType, fileName: input.idFileName, addedOn: today },
    };
  }
  return next;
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

/* ---------- Account details: one request to the court ---------- */

/** The details as they stand, which a request is measured against. */
export type AccountDetails = { name: string; barNumber: string };

export type AccountDetailsInput = { name: string; barNumber: string; barIdFileName?: string };

export type AccountDetailsProblem = "nameMissing" | "barNumberMissing" | "fileMissing";

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The request still waiting on the court, if any. One at a time. */
export function pendingDetailsChange(
  settings: CitizenAccountSettings,
): AccountDetailsChange | undefined {
  return settings.changes.find((change) => change.status === "pending");
}

/** Where the details stand: a request waiting for the court, or the day it last made one. */
export type DetailsChangeStatus =
  { state: "pending"; change: AccountDetailsChange } | { state: "changed"; on: string };

export function detailsChangeStatus(
  settings: CitizenAccountSettings,
): DetailsChangeStatus | undefined {
  const pending = pendingDetailsChange(settings);
  if (pending) return { state: "pending", change: pending };
  const approved = [...settings.changes].reverse().find((change) => change.status === "approved");
  return approved?.decidedOn ? { state: "changed", on: approved.decidedOn } : undefined;
}

/** What a request would change: only the details that differ from now. */
export function detailsDiff(
  input: AccountDetailsInput,
  current: AccountDetails,
): Pick<AccountDetailsChange, "name" | "barNumber" | "barIdFileName"> {
  return {
    ...(same(input.name, current.name) ? {} : { name: input.name.trim() }),
    ...(same(input.barNumber, current.barNumber) ? {} : { barNumber: input.barNumber.trim() }),
    ...(input.barIdFileName ? { barIdFileName: input.barIdFileName } : {}),
  };
}

/**
 * What is wrong before a request is sent: a blank name or number, or a new number
 * without the Bar Council ID card that shows it.
 */
export function detailsChangeProblems(
  input: AccountDetailsInput,
  current: AccountDetails,
): AccountDetailsProblem[] {
  const problems: AccountDetailsProblem[] = [];
  if (!input.name.trim()) problems.push("nameMissing");
  if (!input.barNumber.trim()) problems.push("barNumberMissing");
  else if (!same(input.barNumber, current.barNumber) && !input.barIdFileName) {
    problems.push("fileMissing");
  }
  return problems;
}

/** Send what changed as one request. Nothing is sent while one waits, or if nothing changed. */
export function sendDetailsChange(
  settings: CitizenAccountSettings,
  input: AccountDetailsInput,
  current: AccountDetails,
  today: string,
): CitizenAccountSettings {
  const diff = detailsDiff(input, current);
  if (pendingDetailsChange(settings) || Object.keys(diff).length === 0) return settings;
  const change: AccountDetailsChange = {
    id: `details-${settings.changes.length + 1}`,
    ...diff,
    sentOn: today,
    status: "pending",
  };
  return { ...settings, changes: [...settings.changes, change] };
}

export function withdrawDetailsChange(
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
 * The court approves the waiting request. New Bar details take effect in the settings;
 * an approved name is handed back, because the name lives with the shell, not here.
 */
export function approveDetailsChanges(
  settings: CitizenAccountSettings,
  barNumber: string,
  today: string,
): { settings: CitizenAccountSettings; name?: string } {
  const pending = pendingDetailsChange(settings);
  if (!pending) return { settings };
  const barChanged = Boolean(pending.barNumber || pending.barIdFileName);
  const next: CitizenAccountSettings = {
    ...settings,
    ...(barChanged
      ? {
          barDetails: {
            barNumber: pending.barNumber ?? settings.barDetails?.barNumber ?? barNumber,
            barIdFileName: pending.barIdFileName ?? settings.barDetails?.barIdFileName ?? "",
            approvedOn: today,
          },
        }
      : {}),
    changes: settings.changes.map((change) =>
      change.id === pending.id ? { ...change, status: "approved", decidedOn: today } : change,
    ),
  };
  return { settings: next, ...(pending.name ? { name: pending.name } : {}) };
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
