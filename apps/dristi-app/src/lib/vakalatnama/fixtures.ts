/**
 * The sandbox's filed cases: a few rows standing in for the court's index. Reached only
 * through the repository (`data/`).
 */

import type { FiledCase } from "./registries";

export const LITIGANT_CASES: FiledCase[] = [
  { caseNumber: "KL-000482-2025", title: "Sunil Varghese vs M. Raghavan", court: "24×7 ON Court" },
  {
    caseNumber: "KL-001139-2024",
    title: "Sunil Varghese vs Sunrise Traders",
    court: "JMFC Court, Ernakulam",
    caseType: "pss25",
  },
  { caseNumber: "KL-000917-2026", title: "Sunil Varghese vs K. Devan", court: "24×7 ON Court" },
];
