/**
 * The cases sandbox: the demo fixtures, read-only. Design owns this file.
 *
 * Plain arrays, so it also works in server components (the cases list renders on the
 * server). The demo is frozen on `FIXTURE_TODAY` so "due in 3 days" always reads right.
 * Nothing is stored, so nothing survives or changes across a reload.
 */

import { CASES, FIXTURE_TODAY } from "../fixtures";
import { PARTY_CASES } from "../party-cases";
import { caseTypeCode, type CaseTypeCode } from "../case-type";
import type { CaseRecord } from "../types";
import type { CasesRepository } from "./repository";

export class SandboxCasesRepository implements CasesRepository {
  async listOfficeCases(): Promise<CaseRecord[]> {
    return CASES;
  }
  async listPartyCases(): Promise<CaseRecord[]> {
    return PARTY_CASES;
  }
  async today(): Promise<string> {
    return FIXTURE_TODAY;
  }
  async caseTypesOf(caseNumbers: readonly string[]): Promise<Record<string, CaseTypeCode>> {
    const types: Record<string, CaseTypeCode> = {};
    for (const number of caseNumbers) types[number] = demoCaseType(number);
    return types;
  }
}

/** The cases this sandbox holds, by number, with the type each carries. */
const KNOWN: ReadonlyMap<string, CaseTypeCode> = new Map(
  [...CASES, ...PARTY_CASES].map((record) => [record.caseNumber, caseTypeCode(record)]),
);

/**
 * The court screens run their own demo cases, which this sandbox does not hold. For
 * those, about one in four cases numbered 2025 or later is a PSS case: the type is new,
 * so no older case is one (the court demo numbers its current cases 2025). The rule is
 * fixed per number, so a case reads the same on every screen.
 */
function demoCaseType(caseNumber: string): CaseTypeCode {
  const known = KNOWN.get(caseNumber);
  if (known) return known;
  const year = Number(caseNumber.match(/(\d{4})\s*$/)?.[1] ?? 0);
  if (year < 2025) return "s138";
  let hash = 0;
  for (const char of caseNumber) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash % 4 === 1 ? "pss25" : "s138";
}
