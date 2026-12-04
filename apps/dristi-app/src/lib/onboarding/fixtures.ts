import type { CaseSummary } from "./content";

/**
 * The demo summons case, as the walkthrough shows it before sign-in. Summary only: the
 * complaint and annexures stay behind sign-in, because a summons link travels on
 * WhatsApp. Read only by the sandbox (`data/sandbox.ts`).
 */
export const DEMO_SUMMONS_CASE: CaseSummary = {
  accusedName: "Rajan Krishnan Nair",
  caseNumber: "CC 847/2026",
  cnr: "KL-0423-CC-0847-2026",
  court: "Court of the Judicial First Class Magistrate I · Court No. 3",
  courtAddress: "District Court Complex",
  hearingDate: "Friday, 18 September 2026, 10:30 AM",
  complainant: "South Indian Bank Ltd.",
  filedAgainst: ["Rajan Krishnan Nair", "Suresh Babu P"],
  filingDate: "31 July 2026",
  chequeAmount: "₹1,85,000",
  chequeNumber: "004512",
  chequeDate: "2 May 2026",
};
