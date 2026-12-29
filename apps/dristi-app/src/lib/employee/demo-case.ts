import type { CaseTypeCode } from "@/lib/cases/case-type";

/**
 * The demo case a court list opens. The lists' rows have no case record behind them, so
 * each opens the one demo case of its type.
 */
export function demoCaseHref(caseType: CaseTypeCode, section?: string): string {
  const href = `/employee/cases/${caseType === "pss25" ? "c-1008" : "c-1001"}`;
  return section ? `${href}?section=${section}` : href;
}
