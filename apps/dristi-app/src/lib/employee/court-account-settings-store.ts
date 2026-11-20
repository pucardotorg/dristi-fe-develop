/**
 * Each court login's Settings, kept in this browser by username.
 *
 * Modelled on `nav-shown.ts`: an in-memory map restored from `localStorage` once, lazily,
 * on the client, so the server's first paint and hydration agree on nothing stored. Read
 * it through `components/employee/use-court-account-settings.ts`. A real build replaces
 * this module with the staff directory and a settings service; the screens do not change.
 */

import {
  EMPTY_COURT_ACCOUNT_SETTINGS,
  PROBLEM_TOPICS,
  type CourtAccountSettings,
  type ProblemReport,
  type SettingsRequest,
} from "./court-account-settings";

const KEY = "dristi.court-account-settings.v1";

type SettingsByUsername = Readonly<Record<string, CourtAccountSettings>>;

const NONE: SettingsByUsername = Object.freeze({});
let all: SettingsByUsername = NONE;
let restored = false;
const listeners = new Set<() => void>();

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
    (r.kind === "profile" || r.kind === "access") &&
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
function parseOne(value: unknown): CourtAccountSettings {
  const v = fields(value);
  if (!v) return EMPTY_COURT_ACCOUNT_SETTINGS;
  const dsc = fields(v.dsc);
  return {
    requests: Array.isArray(v.requests) ? v.requests.filter(isRequest) : [],
    reports: Array.isArray(v.reports) ? v.reports.filter(isReport) : [],
    emailUpdates: v.emailUpdates === true,
    ...(isString(v.name) ? { name: v.name } : {}),
    ...(isString(v.designation) ? { designation: v.designation } : {}),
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

function restore(): void {
  if (restored || typeof window === "undefined") return;
  restored = true;
  try {
    const stored = window.localStorage.getItem(KEY);
    if (stored === null) return;
    const parsed = fields(JSON.parse(stored));
    if (!parsed) return;
    all = Object.fromEntries(
      Object.entries(parsed).map(([username, value]) => [username, parseOne(value)]),
    );
  } catch {
    // Private mode, a cleared quota or a malformed value. Nothing stored stands.
  }
}

export function subscribeToCourtAccountSettings(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Every account's settings. The same object until something changes. */
export function readCourtAccountSettings(): SettingsByUsername {
  restore();
  return all;
}

export function serverCourtAccountSettings(): SettingsByUsername {
  return NONE;
}

/** One account's settings out of the map: stored, or the empty defaults. */
export function courtAccountSettingsOf(
  map: SettingsByUsername,
  username: string,
): CourtAccountSettings {
  return map[username] ?? EMPTY_COURT_ACCOUNT_SETTINGS;
}

/** Change one account's settings and tell every reader. */
export function updateCourtAccountSettings(
  username: string,
  change: (settings: CourtAccountSettings) => CourtAccountSettings,
): void {
  const current = readCourtAccountSettings();
  const before = courtAccountSettingsOf(current, username);
  const after = change(before);
  if (after === before) return;
  all = { ...current, [username]: after };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // Storage full or blocked: the change holds until the page is reloaded.
  }
  for (const listener of listeners) listener();
}
