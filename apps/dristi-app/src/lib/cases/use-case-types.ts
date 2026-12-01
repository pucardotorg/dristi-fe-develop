"use client";

import * as React from "react";

import { isNotIntegratedError } from "@/lib/data/source";

import { caseTypeCode, type CaseTypeCode } from "./case-type";
import { getCasesRepository } from "./data";

export type CaseTypesStatus = "loading" | "ready" | "not-connected" | "failed";

export type CaseTypes = {
  status: CaseTypesStatus;
  /** A number the answer left out is a Section 138 case (`caseTypesOf`). */
  typeOf: (caseNumber: string) => CaseTypeCode;
};

type Answer = {
  key: string;
  status: Exclude<CaseTypesStatus, "loading">;
  types: Record<string, CaseTypeCode>;
};

/**
 * The case type of each listed case, for screens whose own records do not carry one (court
 * lists, People, Join a case). One question per list, asked again when the list changes.
 * "Not connected yet" is its own state, never a failure to retry.
 */
export function useCaseTypes(caseNumbers: readonly string[]): CaseTypes {
  const numbers = [...new Set(caseNumbers)].sort();
  const key = numbers.join("\n");
  const [answer, setAnswer] = React.useState<Answer | null>(null);

  React.useEffect(() => {
    if (!key) return;
    let live = true;
    getCasesRepository()
      .caseTypesOf(key.split("\n"))
      .then(
        (types) => live && setAnswer({ key, status: "ready", types }),
        (error: unknown) =>
          live &&
          setAnswer({
            key,
            status: isNotIntegratedError(error) ? "not-connected" : "failed",
            types: {},
          }),
      );
    return () => {
      live = false;
    };
  }, [key]);

  const current = answer?.key === key ? answer : null;
  return {
    status: !key ? "ready" : (current?.status ?? "loading"),
    typeOf: (caseNumber) => caseTypeCode({ caseType: current?.types[caseNumber] }),
  };
}
