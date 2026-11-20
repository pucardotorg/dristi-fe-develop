"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";

import { CourtSettingsReportDialog } from "./court-settings-report-dialog";

/** Beside the Help & support heading: the section's one action. */
export function CourtSettingsHelpAction() {
  const t = useTranslations();
  const [reporting, setReporting] = React.useState(false);
  return (
    <>
      <Button type="button" onClick={() => setReporting(true)}>
        {t("courtSettingsHelpAction_reportAProblem")}
      </Button>
      <CourtSettingsReportDialog open={reporting} onOpenChange={setReporting} />
    </>
  );
}
