/**
 * The sandbox's filed cases: a few rows standing in for the court's index. Reached only
 * through the repository (`data/`).
 */

import type { FiledCase } from "./registries";

export const LITIGANT_CASES: FiledCase[] = [
  { caseNumber: "KL-000482-2025", title: "data_chequeBounceVMRaghavan", court: "24×7 ON Court" },
  {
    caseNumber: "KL-001139-2024",
    title: "data_chequeBounceVSunriseTraders",
    court: "JMFC Court, Ernakulam",
  },
  { caseNumber: "KL-000917-2026", title: "data_chequeBounceVKDevan", court: "24×7 ON Court" },
];
