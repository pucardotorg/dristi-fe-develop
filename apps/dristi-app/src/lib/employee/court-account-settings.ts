/**
 * What a court login keeps in its Settings, and the rules for changing it.
 *
 * Pure: every function takes the settings and returns new ones, and anything dated takes
 * `today`, so the rules are testable without a browser. The browser store is
 * `court-account-settings-store.ts`.
 *
 * **Requests, not edits.** A court login cannot change its own name, designation,
 * courtrooms or roles: the establishment does, in its staff records ("There is no
 * self-service", RLE-03, REG-38). Settings sends a request, shows it pending, and lets the
 * person withdraw it. Approving is the court's act; the demo stands in for it.
 */

import type { Courtroom } from "./sign-in";

export type SettingsRequestKind = "profile" | "access";
export type ProfileField = "name" | "designation";
export type SettingsRequestStatus = "pending" | "approved" | "withdrawn";

export type SettingsRequest = {
  id: string;
  kind: SettingsRequestKind;
  /** Which profile detail, for a profile request. */
  field?: ProfileField;
  /** The new value, or for an access request what should change. */
  value: string;
  reason: string;
  sentOn: string;
  status: SettingsRequestStatus;
  decidedOn?: string;
};

/** A DSC read from the token on this computer, as Settings keeps it. */
export type DscCertificate = {
  holder: string;
  issuer: string;
  serial: string;
  validTo: string;
  addedOn: string;
};

export type ProblemTopic = "signing-in" | "hearings" | "orders" | "signing" | "process" | "other";

export const PROBLEM_TOPICS: readonly ProblemTopic[] = [
  "signing-in",
  "hearings",
  "orders",
  "signing",
  "process",
  "other",
];

export type ProblemReport = {
  reference: string;
  topic: ProblemTopic;
  caseNumber: string;
  details: string;
  sentOn: string;
};

export type CourtAccountSettings = {
  requests: readonly SettingsRequest[];
  /** What an approved profile request changed. */
  name?: string;
  designation?: string;
  /** The courtroom sign-in opens on, for an account with more than one. */
  signInCourtroom?: string;
  passwordChangedOn?: string;
  dsc?: DscCertificate;
  emailUpdates: boolean;
  reports: readonly ProblemReport[];
};

export const EMPTY_COURT_ACCOUNT_SETTINGS: CourtAccountSettings = Object.freeze({
  requests: [],
  emailUpdates: false,
  reports: [],
});

/* ---------- Requests ---------- */

/** The request of this kind still waiting on the court, if any. One at a time. */
export function pendingRequest(
  settings: CourtAccountSettings,
  kind: SettingsRequestKind,
): SettingsRequest | undefined {
  return settings.requests.find((request) => request.kind === kind && request.status === "pending");
}

/** Where a request stands: waiting for the court, or the day the court last made the change. */
export type RequestStatus =
  { state: "pending"; request: SettingsRequest } | { state: "changed"; on: string };

/**
 * The status to show beside a detail. A profile detail shows only the requests that name
 * it; courtrooms and roles show any request of their kind.
 */
export function requestStatus(
  settings: CourtAccountSettings,
  kind: SettingsRequestKind,
  field?: ProfileField,
): RequestStatus | undefined {
  const about = (request: SettingsRequest) =>
    request.kind === kind && (field === undefined || request.field === field);
  const pending = settings.requests.find(
    (request) => about(request) && request.status === "pending",
  );
  if (pending) return { state: "pending", request: pending };
  const approved = [...settings.requests]
    .reverse()
    .find((request) => about(request) && request.status === "approved");
  return approved?.decidedOn ? { state: "changed", on: approved.decidedOn } : undefined;
}

export type RequestInput = {
  kind: SettingsRequestKind;
  field?: ProfileField;
  value: string;
  reason: string;
};

/** Send a request. A second one of the same kind waits until the first is settled. */
export function sendRequest(
  settings: CourtAccountSettings,
  input: RequestInput,
  today: string,
): CourtAccountSettings {
  if (pendingRequest(settings, input.kind)) return settings;
  const request: SettingsRequest = {
    id: `${input.kind}-${settings.requests.length + 1}`,
    kind: input.kind,
    ...(input.kind === "profile" ? { field: input.field ?? "name" } : {}),
    value: input.value.trim(),
    reason: input.reason.trim(),
    sentOn: today,
    status: "pending",
  };
  return { ...settings, requests: [...settings.requests, request] };
}

export function withdrawRequest(
  settings: CourtAccountSettings,
  id: string,
  today: string,
): CourtAccountSettings {
  return {
    ...settings,
    requests: settings.requests.map((request) =>
      request.id === id && request.status === "pending"
        ? { ...request, status: "withdrawn", decidedOn: today }
        : request,
    ),
  };
}

/**
 * The court approves every pending request. A profile request's new value takes effect;
 * an access request changes the staff record, which this build does not hold, so it is
 * marked approved and nothing else moves.
 */
export function approveRequests(
  settings: CourtAccountSettings,
  today: string,
): CourtAccountSettings {
  let next: CourtAccountSettings = { ...settings };
  for (const request of settings.requests) {
    if (request.status !== "pending" || request.kind !== "profile") continue;
    if (request.field === "designation") next = { ...next, designation: request.value };
    else next = { ...next, name: request.value };
  }
  return {
    ...next,
    requests: settings.requests.map((request) =>
      request.status === "pending" ? { ...request, status: "approved", decidedOn: today } : request,
    ),
  };
}

export function hasPendingRequests(settings: CourtAccountSettings): boolean {
  return settings.requests.some((request) => request.status === "pending");
}

/* ---------- Password ---------- */

export const PASSWORD_MIN_LENGTH = 8;

export type PasswordProblem =
  "currentMissing" | "tooShort" | "hasUsername" | "hasName" | "sameAsCurrent" | "mismatch";

export type PasswordInput = { current: string; next: string; confirm: string };

/**
 * What is wrong with a new password, every problem at once. The rules are the citizen
 * side's (REG-40–44: eight characters or more, not the person's own identifiers), with
 * the username in place of the mobile number.
 */
export function passwordProblems(
  input: PasswordInput,
  account: { username: string; name: string },
): PasswordProblem[] {
  const problems: PasswordProblem[] = [];
  const next = input.next.toLowerCase();
  if (!input.current) problems.push("currentMissing");
  if (input.next.length < PASSWORD_MIN_LENGTH) problems.push("tooShort");
  if (account.username && next.includes(account.username.toLowerCase())) {
    problems.push("hasUsername");
  }
  const nameParts = account.name
    .toLowerCase()
    .split(/\s+/)
    .filter((part) => part.length >= 3);
  if (nameParts.some((part) => next.includes(part))) problems.push("hasName");
  if (input.current && input.next === input.current) problems.push("sameAsCurrent");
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

export type ReportInput = { topic: ProblemTopic; caseNumber: string; details: string };

/** A reference to quote to the help desk: the day and that day's count, `PR-20261120-001`. */
export function reportReference(reports: readonly ProblemReport[], today: string): string {
  const sameDay = reports.filter((report) => report.sentOn === today).length;
  return `PR-${today.split("-").join("")}-${String(sameDay + 1).padStart(3, "0")}`;
}

export function sendReport(
  settings: CourtAccountSettings,
  input: ReportInput,
  today: string,
): { settings: CourtAccountSettings; reference: string } {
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

/* ---------- Sign-in courtroom ---------- */

/**
 * The room sign-in should open on: the saved one if it is still one of the account's
 * rooms, otherwise the first. A room taken off the account falls back on its own.
 */
export function signInCourtroomFor(
  settings: CourtAccountSettings,
  rooms: readonly Courtroom[],
): Courtroom | undefined {
  return rooms.find((room) => room.name === settings.signInCourtroom) ?? rooms[0];
}
