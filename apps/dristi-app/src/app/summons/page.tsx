import type { Metadata } from "next";

import { SummonsDocument } from "@/components/summons/summons-document";
import { SummonsFit, SummonsToolbar } from "@/components/summons/summons-toolbar";
import { toCourtId } from "@/lib/court/profiles";
import { serverCourt } from "@/lib/court/server";
import type { CaseTypeCode } from "@/lib/cases/case-type";
import { getCasesRepository } from "@/lib/cases/data";
import { SUMMONS_FACTS } from "@/lib/summons/content";

import "./summons.css";

export const metadata: Metadata = { title: "Summons" };

/**
 * `/summons` — the summons an accused person was sent, v15. One version for paper and
 * screen: addresses are written in full, and are links on screen.
 *
 * **The state comes from the URL.** A real summons link is unique to the state that sent
 * it, so `?court=gujarat` decides the court name, numbers, places and language line here.
 * Without it, the court picked in Settings stands in, which is how the onboarding modal's
 * "View the original summons" opens it in the demo.
 */
export default async function SummonsPage({
  searchParams,
}: {
  searchParams: Promise<{ court?: string }>;
}) {
  const params = await searchParams;
  const court = toCourtId(params.court) ?? (await serverCourt());
  /* The case's type names the statute (PSS-02). Where the backend cannot say yet, the
     summons keeps Section 138, the type of every case filed so far. */
  const types = await getCasesRepository()
    .caseTypesOf([SUMMONS_FACTS.caseNumber])
    .catch(() => ({}) as Record<string, CaseTypeCode>);
  const caseType = types[SUMMONS_FACTS.caseNumber];

  return (
    <main className="summons-desk flex flex-1 flex-col items-center gap-6 bg-muted px-4 py-6 md:px-8 md:py-8">
      <SummonsToolbar />
      <SummonsFit>
        <SummonsDocument court={court} caseType={caseType} />
      </SummonsFit>
    </main>
  );
}
