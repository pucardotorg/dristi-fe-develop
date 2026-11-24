"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";

import { CitizenSettingsReportDialog } from "./citizen-settings-report-dialog";

/** At the foot of the My reports card: sends a new report to the list above it. */
export function CitizenSettingsHelpAction() {
  const t = useTranslations();
  const [reporting, setReporting] = React.useState(false);
  return (
    <>
      <Button type="button" variant="outline" onClick={() => setReporting(true)}>
        {t("citizenSettingsHelpAction_reportAProblem")}
      </Button>
      <CitizenSettingsReportDialog open={reporting} onOpenChange={setReporting} />
    </>
  );
}
