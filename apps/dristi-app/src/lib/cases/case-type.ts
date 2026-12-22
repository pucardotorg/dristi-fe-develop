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

/** The short title, for screens: "S-138, NI Act" or "S-25, PSS Act". */
export function caseTypeShort(code: CaseTypeCode): string {
  return code === PSS_CASE_TYPE.code ? PSS_CASE_TYPE.short : CASE_TYPE.short;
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
  if (offered.length < 2) return null;
  return caseTypeShort(record.caseType ?? CASE_TYPE.code);
}
