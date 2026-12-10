import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { NewFiling } from "@/components/filing/new-filing";
import { courtProfile } from "@/lib/court/profiles";
import { serverCourt } from "@/lib/court/server";
import { PSS_CASE_TYPE } from "@/lib/filing/options";
import { FILINGS_HOME } from "@/lib/filing/steps";

export const metadata: Metadata = { title: PSS_CASE_TYPE.title };

/**
 * Creates a blank PSS Act draft and opens it at the documents step. A court that does not
 * offer the case type (Kerala, PSS-04) sends the link back to File a case.
 */
export default async function NewPssFilingPage() {
  const court = await serverCourt();
  if (!courtProfile(court).caseTypes.includes(PSS_CASE_TYPE.code)) redirect(FILINGS_HOME);
  return <NewFiling caseType={PSS_CASE_TYPE.code} />;
}
