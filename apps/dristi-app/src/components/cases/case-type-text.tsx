"use client";

import type { CaseTypeCode } from "@/lib/cases/case-type";

import { useCaseTypeLabel } from "./use-case-type-label";

/** A table cell's case type, in the running court's words; nothing where it names none. */
export function CaseTypeText({ record }: { record: { caseType?: CaseTypeCode } }) {
  return useCaseTypeLabel(record);
}
