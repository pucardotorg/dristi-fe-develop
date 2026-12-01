/**
 * A case's type, and what screens and documents call it (PSS PRD `PSS-02`).
 *
 * Two types: a complaint under Section 138 of the Negotiable Instruments Act, and one
 * under Section 25 of the Payment and Settlement Systems Act, 2007. Screens show the
 * short title; documents show the long one. A state offers the types its court profile
 * lists (`PSS-04`: Gujarat and Punjab & Haryana offer PSS, Kerala does not).
 *
 * A record that carries no type is a Section 138 case: every case filed before the PSS
 * type existed is one, and the backend does not send a type yet.
 */

import { CASE_TYPE, PSS_CASE_TYPE } from "@/lib/filing/options";
import type { FilingDraft } from "@/lib/filing/types";

export type CaseTypeCode = FilingDraft["caseType"];

/** Every type, in the order screens list them. */
export const CASE_TYPE_CODES: readonly CaseTypeCode[] = [CASE_TYPE.code, PSS_CASE_TYPE.code];

/** The type of a record that may not carry one. */
export function caseTypeCode(record: { caseType?: CaseTypeCode }): CaseTypeCode {
  return record.caseType ?? CASE_TYPE.code;
}

/**
 * A type held as free text on an older record (a join case's `caseType`): the PSS code
 * names a PSS case; anything else ("NIA S138") is a Section 138 case.
 */
export function caseTypeFromText(value: string | undefined): CaseTypeCode {
  return value === PSS_CASE_TYPE.code ? PSS_CASE_TYPE.code : CASE_TYPE.code;
}

/** The short title, for screens: "S-138, NI Act" or "S-25, PSS Act". */
export function caseTypeShort(code: CaseTypeCode): string {
  return code === PSS_CASE_TYPE.code ? PSS_CASE_TYPE.short : CASE_TYPE.short;
}

/**
 * The long title, for documents. PSS-02 gives the PSS one. The Section 138 line keeps
 * the words documents already print, so a Section 138 case's papers do not change.
 */
export function caseTypeLong(code: CaseTypeCode): string {
  return code === PSS_CASE_TYPE.code
    ? "Section 25 of the Payment and Settlement Systems Act, 2007"
    : "Section 138, Negotiable Instruments Act";
}

/**
 * A document's words for the statute a case is under. A Section 138 case keeps the words
 * the document already prints (`s138Wording`); a PSS case gets its long title (PSS-02).
 */
export function caseTypeWording(code: CaseTypeCode, s138Wording: string): string {
  return code === PSS_CASE_TYPE.code ? caseTypeLong(code) : s138Wording;
}

/**
 * The case's type as a court that hears `offered` would file it. The demo's cases are
 * shared by every state, so a PSS case seen in a single-type court reads as that
 * court's one type rather than as a type the state never offers.
 */
export function caseTypeIn(
  record: { caseType?: CaseTypeCode },
  offered: readonly CaseTypeCode[],
): CaseTypeCode {
  const code = caseTypeCode(record);
  return offered.includes(code) ? code : (offered[0] ?? CASE_TYPE.code);
}

/**
 * Whether a court's screens name the case type at all. With one type there is nothing
 * to tell apart, so a single-type state (Kerala) shows its screens as before. Whether
 * Kerala should show the type anyway is open (`docs/product/open-questions.md`).
 */
export function showsCaseType(offered: readonly CaseTypeCode[]): boolean {
  return offered.length > 1;
}
