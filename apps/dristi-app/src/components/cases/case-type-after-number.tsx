"use client";

import { useCaseTypeCode } from "@/components/cases/use-case-type-column";
import { useCourt } from "@/components/court/court-provider";
import { caseTypeIn, caseTypeShort, showsCaseType, type CaseTypeCode } from "@/lib/cases/case-type";

type TypedRecord = { caseType?: CaseTypeCode; caseNumber: string };

/**
 * The record's type as this court files it: its own type, or where it carries none (a
 * record the court screens build) the shared lookup's answer for its number, so every
 * screen names the case alike. A court that hears one type reads that type.
 */
export function useRecordCaseType(record: TypedRecord): CaseTypeCode {
  const { profile } = useCourt();
  const looked = useCaseTypeCode(record.caseType ? "" : record.caseNumber);
  return caseTypeIn({ caseType: record.caseType ?? looked }, profile.caseTypes);
}

/**
 * " · S-25, PSS Act" after a case number (impact tracker §3: every case overview shows
 * the case type). Placing it after the number is a design choice, not a source rule.
 * Nothing in a court that hears one type, where there is nothing to tell apart.
 */
export function CaseTypeAfterNumber({ record }: { record: TypedRecord }) {
  const { profile } = useCourt();
  const caseType = useRecordCaseType(record);
  if (!showsCaseType(profile.caseTypes)) return null;
  /* One piece: a narrow line moves the whole type down rather than breaking it. */
  return (
    <span className="whitespace-nowrap">
      <span aria-hidden>{" · "}</span>
      {caseTypeShort(caseType)}
    </span>
  );
}

/**
 * The case type on a line of its own, under the number on a phone card, where there is
 * no Case type column. Nothing in a court that hears one type.
 */
export function CaseTypeLine({ record }: { record: TypedRecord }) {
  const { profile } = useCourt();
  const caseType = useRecordCaseType(record);
  if (!showsCaseType(profile.caseTypes)) return null;
  return <span className="text-body-compact text-muted-foreground">{caseTypeShort(caseType)}</span>;
}
