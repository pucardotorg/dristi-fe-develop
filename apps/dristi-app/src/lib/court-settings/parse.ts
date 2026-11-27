/**
 * Reading a court login's stored Settings back: keeps only what still has the shape this
 * build reads, so a record saved by an older build never breaks a screen. Pure; the
 * sandbox (`data/indexeddb.ts`) checks what it stores with it.
 */

import {
  EMPTY_COURT_ACCOUNT_SETTINGS,
  PROBLEM_TOPICS,
  type CourtAccountSettings,
  type ProblemReport,
  type SettingsRequest,
} from "@/lib/employee/court-account-settings";

const isString = (value: unknown): value is string => typeof value === "string";

/** A stored object's fields, each still to be checked; anything else is no record. */
function fields(value: unknown): Record<string, unknown> | null {
  // Safe: only after confirming a non-null object, and every field stays `unknown`.
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null;
}

function isRequest(value: unknown): value is SettingsRequest {
  const r = fields(value);
  if (!r) return false;
  return (
    isString(r.id) &&
    r.kind === "access" &&
    isString(r.value) &&
    isString(r.reason) &&
    isString(r.sentOn) &&
    (r.status === "pending" || r.status === "approved" || r.status === "withdrawn")
  );
}

function isReport(value: unknown): value is ProblemReport {
  const r = fields(value);
  if (!r) return false;
  return (
    isString(r.reference) &&
    PROBLEM_TOPICS.some((topic) => topic === r.topic) &&
    isString(r.caseNumber) &&
    isString(r.details) &&
    isString(r.sentOn)
  );
}

/** One account's stored settings, keeping only what still has the shape this build reads. */
export function parseCourtAccountSettings(value: unknown): CourtAccountSettings {
  const v = fields(value);
  if (!v) return EMPTY_COURT_ACCOUNT_SETTINGS;
  const dsc = fields(v.dsc);
  return {
    requests: Array.isArray(v.requests) ? v.requests.filter(isRequest) : [],
    reports: Array.isArray(v.reports) ? v.reports.filter(isReport) : [],
    ...(isString(v.signInCourtroom) ? { signInCourtroom: v.signInCourtroom } : {}),
    ...(isString(v.passwordChangedOn) ? { passwordChangedOn: v.passwordChangedOn } : {}),
    ...(dsc &&
    isString(dsc.holder) &&
    isString(dsc.issuer) &&
    isString(dsc.serial) &&
    isString(dsc.validTo) &&
    isString(dsc.addedOn)
      ? {
          dsc: {
            holder: dsc.holder,
            issuer: dsc.issuer,
            serial: dsc.serial,
            validTo: dsc.validTo,
            addedOn: dsc.addedOn,
          },
        }
      : {}),
  };
}
