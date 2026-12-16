/**
 * Reading a citizen account's stored Settings back: keeps only what still has the shape
 * this build reads, so a record saved by an older build (or by hand) never breaks a
 * screen. Pure; the sandbox (`data/indexeddb.ts`) checks what it stores with it.
 */

import { PROBLEM_TOPICS, EMPTY_CITIZEN_ACCOUNT_SETTINGS } from "./account";
import type {
  Address,
  AdvocateRequest,
  AccountDetailsChange,
  BarDetails,
  CitizenAccountSettings,
  DscCertificate,
  OfficialId,
  ProblemReport,
} from "./types";

const isString = (value: unknown): value is string => typeof value === "string";

/** A stored object's fields, each still to be checked; anything else is no record. */
function fields(value: unknown): Record<string, unknown> | null {
  // Safe: only after confirming a non-null object, and every field stays `unknown`.
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null;
}

function parseAddress(value: unknown): Address | undefined {
  const a = fields(value);
  if (!a) return undefined;
  const { line1, city, pin, district, state } = a;
  return isString(line1) && isString(city) && isString(pin) && isString(district) && isString(state)
    ? { line1, city, pin, district, state }
    : undefined;
}

const ID_TYPES = ["aadhaar", "licence", "pan", "passport", "voter", "other"] as const;

function parseOfficialId(value: unknown): OfficialId | undefined {
  const v = fields(value);
  if (!v || !isString(v.fileName) || !isString(v.addedOn)) return undefined;
  const type = ID_TYPES.find((id) => id === v.type);
  return type ? { type, fileName: v.fileName, addedOn: v.addedOn } : undefined;
}

function parseDsc(value: unknown): DscCertificate | undefined {
  const v = fields(value);
  if (!v) return undefined;
  const { holder, issuer, serial, validTo, addedOn } = v;
  return isString(holder) &&
    isString(issuer) &&
    isString(serial) &&
    isString(validTo) &&
    isString(addedOn)
    ? { holder, issuer, serial, validTo, addedOn }
    : undefined;
}

function parseRequest(value: unknown): AdvocateRequest | undefined {
  const v = fields(value);
  if (!v || !isString(v.barNumber) || !isString(v.barIdFileName) || !isString(v.sentOn)) {
    return undefined;
  }
  const status = (["pending", "approved", "withdrawn"] as const).find((s) => s === v.status);
  if (!status) return undefined;
  return {
    barNumber: v.barNumber,
    barIdFileName: v.barIdFileName,
    sentOn: v.sentOn,
    status,
    ...(isString(v.decidedOn) ? { decidedOn: v.decidedOn } : {}),
  };
}

/**
 * One account-details request. A request saved before 25 Nov 2026 named one detail by
 * `kind`; it is read as the same request with that one detail set.
 */
function parseChange(value: unknown): AccountDetailsChange | undefined {
  const v = fields(value);
  if (!v || !isString(v.id) || !isString(v.sentOn)) return undefined;
  const status = (["pending", "approved", "withdrawn"] as const).find((s) => s === v.status);
  if (!status) return undefined;
  const legacyValue = isString(v.value) && v.value ? v.value : undefined;
  const name = isString(v.name) ? v.name : v.kind === "name" ? legacyValue : undefined;
  const barNumber = isString(v.barNumber)
    ? v.barNumber
    : v.kind === "bar-number"
      ? legacyValue
      : undefined;
  const barIdFileName = isString(v.barIdFileName)
    ? v.barIdFileName
    : isString(v.fileName)
      ? v.fileName
      : undefined;
  if (!name && !barNumber && !barIdFileName) return undefined;
  return {
    id: v.id,
    ...(name ? { name } : {}),
    ...(barNumber ? { barNumber } : {}),
    ...(barIdFileName ? { barIdFileName } : {}),
    sentOn: v.sentOn,
    status,
    ...(isString(v.decidedOn) ? { decidedOn: v.decidedOn } : {}),
  };
}

function parseBarDetails(value: unknown): BarDetails | undefined {
  const v = fields(value);
  if (!v) return undefined;
  const { barNumber, barIdFileName, approvedOn } = v;
  return isString(barNumber) && isString(barIdFileName) && isString(approvedOn)
    ? { barNumber, barIdFileName, approvedOn }
    : undefined;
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
export function parseCitizenAccountSettings(value: unknown): CitizenAccountSettings {
  const v = fields(value);
  if (!v) return EMPTY_CITIZEN_ACCOUNT_SETTINGS;
  const address = parseAddress(v.address);
  const barDetails = parseBarDetails(v.barDetails);
  const officialId = parseOfficialId(v.officialId);
  const dsc = parseDsc(v.dsc);
  const advocateRequest = parseRequest(v.advocateRequest);
  return {
    smsUpdates: typeof v.smsUpdates === "boolean" ? v.smsUpdates : true,
    emailUpdates: v.emailUpdates === true,
    reports: Array.isArray(v.reports) ? v.reports.filter(isReport) : [],
    changes: Array.isArray(v.changes)
      ? v.changes.flatMap((change) => {
          const parsed = parseChange(change);
          return parsed ? [parsed] : [];
        })
      : [],
    ...(isString(v.mobile) ? { mobile: v.mobile } : {}),
    ...(isString(v.email) ? { email: v.email } : {}),
    ...(isString(v.passwordSetOn) ? { passwordSetOn: v.passwordSetOn } : {}),
    ...(address ? { address } : {}),
    ...(barDetails ? { barDetails } : {}),
    ...(officialId ? { officialId } : {}),
    ...(dsc ? { dsc } : {}),
    ...(advocateRequest ? { advocateRequest } : {}),
  };
}
