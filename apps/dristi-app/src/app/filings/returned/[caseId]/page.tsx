import type { Metadata } from "next";

import { ReturnedCorrectionScreen } from "@/components/filing/returned-correction-screen";

export const metadata: Metadata = { title: "Returned from scrutiny" };

/**
 * One returned filing's flagged items, read-only. The `caseId` is the row id the
 * "Returned from scrutiny" tab links by — the case id against the backend.
 */
export default async function ReturnedCorrectionPage({
  params,
}: {
  params: Promise<{ caseId: string }>;
}) {
  const { caseId } = await params;
  return <ReturnedCorrectionScreen caseId={decodeURIComponent(caseId)} />;
}
