"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";

import { useCourt } from "@/components/court/court-provider";
import { caseTypeIn, caseTypeShort, showsCaseType, type CaseTypeCode } from "@/lib/cases/case-type";
import { useCaseTypes } from "@/lib/cases/use-case-types";

export type CaseTypeColumn = {
  /** Whether the list draws the column: only where the court hears more than one type. */
  shown: boolean;
  /** The header's words. */
  heading: string;
  /** One row's cell body, from that row's case number as its record holds it. */
  cell: (caseNumber: string) => ReactNode;
  /** The same as plain words, for cells built outside React (registers, their CSV). */
  text: (caseNumber: string) => string;
};

/**
 * The Case type column for a list whose records do not carry the type (impact tracker §3:
 * every list of cases gets the column). It asks the cases data layer once for the whole
 * list. A court that hears one type draws no column and asks nothing.
 */
export function useCaseTypeColumn(caseNumbers: readonly string[]): CaseTypeColumn {
  const t = useTranslations();
  const { profile } = useCourt();
  const shown = showsCaseType(profile.caseTypes);
  const types = useCaseTypes(shown ? caseNumbers : []);
  const text = (caseNumber: string): string => {
    switch (types.status) {
      case "loading":
        return "";
      case "not-connected":
        return t("caseTypeColumn_notConnectedYet");
      case "failed":
        return t("caseTypeColumn_couldNotLoad");
      case "ready":
        return caseTypeShort(types.typeOf(caseNumber));
    }
  };
  return {
    shown,
    heading: t("caseTypeColumn_caseType"),
    text,
    cell: (caseNumber) =>
      types.status === "ready" ? (
        text(caseNumber)
      ) : (
        <span className="text-muted-foreground">{text(caseNumber)}</span>
      ),
  };
}

/**
 * " · S-25, PSS Act" after the case number in a summary whose record does not carry the
 * type (court screens). Nothing in a court that hears one type.
 */
export function CaseTypeAfterCaseNumber({ caseNumber }: { caseNumber: string }) {
  const caseType = useCaseTypeColumn(caseNumber ? [caseNumber] : []);
  if (!caseType.shown || !caseNumber) return null;
  /* One piece, so a narrow cell moves the whole type to the next line rather than
     breaking it inside "S-138, NI Act". */
  return (
    <span className="whitespace-nowrap">
      <span aria-hidden>{" · "}</span>
      {caseType.cell(caseNumber)}
    </span>
  );
}

/**
 * One case's type, for words inside a document or a walkthrough. Until the answer comes,
 * or where the backend cannot give it yet, it reads as Section 138, the type of every
 * case filed so far; a single-type court reads its one type.
 */
export function useCaseTypeCode(caseNumber: string): CaseTypeCode {
  const { profile } = useCourt();
  const types = useCaseTypes(caseNumber && showsCaseType(profile.caseTypes) ? [caseNumber] : []);
  return caseTypeIn({ caseType: types.typeOf(caseNumber) }, profile.caseTypes);
}
