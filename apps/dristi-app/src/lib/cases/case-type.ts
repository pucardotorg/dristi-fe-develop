/**
 * A case's type, and what screens call it (PSS PRD `PSS-02`).
 *
 * Two types: a complaint under Section 138 of the Negotiable Instruments Act, and one
 * under Section 25 of the Payment and Settlement Systems Act, 2007. A state's courts hear
 * the types its profile lists (`PSS-04`: `caseTypes` in `lib/court/profiles.ts`).
 *
 * A record that carries no type is a Section 138 case: every case filed before the PSS
 * type existed is one, and the backend does not send a type yet.
 */

import { CASE_TYPE, PSS_CASE_TYPE } from "@/lib/filing/options";
import type { FilingDraft } from "@/lib/filing/types";

export type CaseTypeCode = FilingDraft["caseType"];

/** The record's type: a record that carries none is a Section 138 case. */
export function caseTypeOf(record: { caseType?: CaseTypeCode }): CaseTypeCode {
  return record.caseType ?? CASE_TYPE.code;
}

/** The short title, for screens: "S-138, NI Act" or "S-25, PSS Act". */
export function caseTypeShort(code: CaseTypeCode): string {
  return code === PSS_CASE_TYPE.code ? PSS_CASE_TYPE.short : CASE_TYPE.short;
}

/** The long title, for documents (`PSS-02`). Section 138 documents each keep their own words. */
export const PSS_LONG_TITLE = "Section 25 of the Payment and Settlement Systems Act, 2007";

/**
 * The record's type as a court that hears `offered` files it. The demo's cases are shared
 * by every state, so a PSS case seen in a court that hears one type reads as that type.
 */
export function caseTypeIn(
  record: { caseType?: CaseTypeCode },
  offered: readonly CaseTypeCode[],
): CaseTypeCode {
  const code = caseTypeOf(record);
  return offered.includes(code) ? code : CASE_TYPE.code;
}

/** The record with its type as a court that hears `offered` files it, for what is written from it. */
export function filedAs<T extends { caseType?: CaseTypeCode }>(
  record: T,
  offered: readonly CaseTypeCode[],
): T & { caseType: CaseTypeCode } {
  return { ...record, caseType: caseTypeIn(record, offered) };
}

/**
 * Whether a court's screens name the case type at all: one that hears a single type
 * (Kerala) has nothing to tell apart.
 */
export function showsCaseType(offered: readonly CaseTypeCode[]): boolean {
  return offered.length > 1;
}

/**
 * Whether a search names the type: "pss", "ni act", "s-25". Only from the start of the
 * section or the Act, three characters or more, and never digits alone, so typing a
 * number like 138 still finds case numbers rather than every Section 138 case.
 */
export function searchNamesCaseType(label: string, needle: string): boolean {
  if (needle.length < 3 || !/[a-z]/.test(needle)) return false;
  const whole = label.toLowerCase();
  return [whole, ...whole.split(", ")].some((part) => part.startsWith(needle));
}

/**
 * What a court's screens call the record's type, or `null` where they name none.
 *
 * A court that hears one type (Kerala) has nothing to tell apart, so its screens stay as
 * they were (owner, 2026-12-22). Listing a second type in the profile turns it on.
 */
export function caseTypeLabel(
  record: { caseType?: CaseTypeCode },
  offered: readonly CaseTypeCode[],
): string | null {
  if (!showsCaseType(offered)) return null;
  return caseTypeShort(caseTypeOf(record));
}
