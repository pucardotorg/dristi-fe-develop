import type { Metadata } from "next";

import { SummonsDocument } from "@/components/summons/summons-document";
import { SummonsNotConnected } from "@/components/summons/summons-not-connected";
import { SummonsFit, SummonsToolbar } from "@/components/summons/summons-toolbar";
import { toCourtId } from "@/lib/court/profiles";
import { serverCourt } from "@/lib/court/server";
import { isNotIntegratedError } from "@/lib/data/source";
import { getSummonsRepository } from "@/lib/summons/data";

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
  searchParams: Promise<{ court?: string; token?: string }>;
}) {
  const params = await searchParams;
  const court = toCourtId(params.court) ?? (await serverCourt());
  const facts = await getSummonsRepository()
    .getSummons(params.token)
    .catch((error: unknown) => {
      // Not connected is a known state, not a failure: say so here, without the error
      // page's Try again. The missing method goes to the server log.
      if (!isNotIntegratedError(error)) throw error;
      console.warn(error.message);
      return null;
    });
  if (!facts) {
    return (
      <main className="flex flex-1 flex-col bg-muted px-4 py-6 md:px-8 md:py-8">
        <SummonsNotConnected />
      </main>
    );
  }

  return (
    <main className="summons-desk flex flex-1 flex-col items-center gap-6 bg-muted px-4 py-6 md:px-8 md:py-8">
      <SummonsToolbar />
      <SummonsFit>
        <SummonsDocument court={court} facts={facts} />
      </SummonsFit>
    </main>
  );
}
