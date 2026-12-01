import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";

import { PSS_CASE_TYPE } from "@/lib/filing/options";
import { FILINGS_HOME } from "@/lib/filing/steps";
import { Button } from "@/components/ui/button";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";

import { courtProfile } from "@/lib/court/profiles";
import { serverCourt } from "@/lib/court/server";

export const metadata: Metadata = { title: PSS_CASE_TYPE.title };

/**
 * Honest stub: the PSS Act case type is listed, but its filing flow is not built yet. A
 * court that does not offer the type (Kerala, PSS-04) sends the link back to File a case.
 */
export default async function PssFilingPage() {
  const court = await serverCourt();
  if (!courtProfile(court).caseTypes.includes(PSS_CASE_TYPE.code)) redirect(FILINGS_HOME);
  const t = await getTranslations();
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-12 sm:px-6">
      <h1 className="text-title font-semibold tracking-tight text-foreground">
        {PSS_CASE_TYPE.title}
      </h1>
      <p className="text-body text-muted-foreground">
        {t("pssActPage_filingAComplaintUnderOffenceIs", { offence: t(PSS_CASE_TYPE.offence) })}
      </p>
      <Button asChild variant="outline" className="w-fit">
        <Link href={FILINGS_HOME}>
          <ArrowLeftIcon data-icon="inline-start" aria-hidden />
          {t("pssActPage_backToDashboard")}
        </Link>
      </Button>
    </main>
  );
}
