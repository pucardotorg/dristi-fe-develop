"use client";

import { useCourt } from "@/components/court/court-provider";
import { caseTypeLabel, showsCaseType, type CaseTypeCode } from "@/lib/cases/case-type";

/** Whether the running court's screens name the case type: a table's column stands or not. */
export function useShowsCaseType(): boolean {
  return showsCaseType(useCourt().profile.caseTypes);
}

/** The record's case type in the running court's words; `null` where it names none. */
export function useCaseTypeLabel(record: { caseType?: CaseTypeCode }): string | null {
  const { profile } = useCourt();
  return caseTypeLabel(record, profile.caseTypes);
}
