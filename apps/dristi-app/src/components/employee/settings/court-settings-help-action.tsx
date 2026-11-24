"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";

import { CourtSettingsReportDialog } from "./court-settings-report-dialog";

/** At the foot of the reports card: sends a new report to the list above it. */
export function CourtSettingsHelpAction() {
  const t = useTranslations();
  const [reporting, setReporting] = React.useState(false);
  return (
    <>
      <Button type="button" variant="outline" onClick={() => setReporting(true)}>
        {t("courtSettingsHelpAction_reportAProblem")}
      </Button>
      <CourtSettingsReportDialog open={reporting} onOpenChange={setReporting} />
    </>
  );
}
