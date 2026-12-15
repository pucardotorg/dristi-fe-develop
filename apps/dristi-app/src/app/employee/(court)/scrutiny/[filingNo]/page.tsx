import type { Metadata } from "next";

import { ScrutinyCaseScreen } from "@/components/employee/scrutiny/scrutiny-case-screen";
import { courtProfile, type AiMode } from "@/lib/court/profiles";
import { serverCourt } from "@/lib/court/server";
import type { Ball } from "@/lib/employee/scrutiny/types";

export const metadata: Metadata = { title: "Case review" };

/**
 * The scrutiny workbench for one filing: filed fields, the document bundle, and the
 * decision to send back or register.
 *
 * The case is read through the repository (`ScrutinyCaseScreen` → `useScrutinyCase`), so
 * the same screen serves the sandbox showcase and the backend (`GET /scrutiny/{id}/`).
 * The route id is the filing's `no` in the sandbox and its case id against the backend;
 * a `null` answer shows a not-found state rather than a hard 404, since the screen is a
 * client component. A backend filing carries no scans yet (no document-content endpoint —
 * see `docs/product/open-questions.md`), so its viewer shows "preview not available yet".
 *
 * The AI mode is the selected court's (`aiMode` in `lib/court/profiles.ts` — off for
 * Punjab). `?ai=on`, `?ai=unavailable` or `?ai=off` overrides it, so every mode can be
 * shown in any court.
 */
export default async function EmployeeScrutinyCasePage({
  params,
  searchParams,
}: {
  params: Promise<{ filingNo: string }>;
  searchParams: Promise<{ ai?: string | string[]; ball?: string | string[] }>;
}) {
  const { filingNo } = await params;
  const profile = courtProfile(await serverCourt());
  const { ai, ball } = await searchParams;
  const mode: AiMode = ai === "on" || ai === "unavailable" || ai === "off" ? ai : profile.aiMode;
  const ballValue: Ball | undefined = ball === "advocate" || ball === "closed" ? ball : undefined;

  return <ScrutinyCaseScreen caseId={decodeURIComponent(filingNo)} ai={mode} ball={ballValue} />;
}
