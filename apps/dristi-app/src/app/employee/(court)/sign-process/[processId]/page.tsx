import type { Metadata } from "next";

import { ProcessDocumentScreen } from "@/components/process/process-document-screen";

export const metadata: Metadata = { title: "Process document" };

/**
 * One process's paper and facts on a page of its own, so a clerk recording returns can
 * keep it open in another tab beside the form.
 */
export default async function ProcessDocumentPage({
  params,
}: {
  params: Promise<{ processId: string }>;
}) {
  const { processId } = await params;
  return <ProcessDocumentScreen id={decodeURIComponent(processId)} />;
}
