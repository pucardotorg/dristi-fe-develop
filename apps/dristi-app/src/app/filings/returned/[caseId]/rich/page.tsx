import type { Metadata } from "next";

import { BackendCorrectionScreen } from "@/components/scrutiny/backend-correction-screen";

export const metadata: Metadata = { title: "Returned from scrutiny" };

/**
 * Temporary test route for the retrofit: the existing rich correction screen mounted
 * against the real backend case. Viewing works here; once the write path reaches parity
 * with the interim screen, this becomes the one correction route and the interim is removed.
 */
export default async function RichCorrectionPage({
  params,
}: {
  params: Promise<{ caseId: string }>;
}) {
  const { caseId } = await params;
  return <BackendCorrectionScreen caseId={decodeURIComponent(caseId)} />;
}
