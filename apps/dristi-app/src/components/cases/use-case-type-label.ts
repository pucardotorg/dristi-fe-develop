"use client";

import { useCourt } from "@/components/court/court-provider";
import { caseTypeLabel, type CaseTypeCode } from "@/lib/cases/case-type";

/** The record's case type in the running court's words; `null` where it names none. */
export function useCaseTypeLabel(record: { caseType?: CaseTypeCode }): string | null {
  const { profile } = useCourt();
  return caseTypeLabel(record, profile.caseTypes);
}
