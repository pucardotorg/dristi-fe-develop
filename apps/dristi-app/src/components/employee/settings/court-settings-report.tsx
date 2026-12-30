"use client";

import { useTranslations } from "next-intl";

import { useCourtAccountSettings } from "@/components/employee/use-court-account-settings";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsEmpty } from "@/components/settings/settings-empty";
import { PROBLEM_TOPIC_LABEL } from "@/lib/employee/court-settings";
import { formatListingDate } from "@/lib/employee/hearings";
import { CourtSettingsHelpAction } from "./court-settings-help-action";

/**
 * Report a problem: the reports this login has sent, each with its reference, and the way
 * to send one at the card's foot. One card, so no title (Support is its own menu link).
 */
export function CourtSettingsReport() {
  const t = useTranslations();
  const [settings] = useCourtAccountSettings();
  const reports = settings.reports;
  return (
    <>
      <SettingsCard sectionTitle action={<CourtSettingsHelpAction />} fill={reports.length === 0}>
        {reports.length === 0 ? (
          <SettingsEmpty title={t("courtSettingsHelp_noReportsSent")} />
        ) : (
          <ul className="flex flex-col divide-y divide-hairline">
            {reports.map((report) => (
              <li key={report.reference} className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <span className="text-body-compact font-medium tabular-nums">
                    {report.reference}
                  </span>
                  <span className="text-caption text-muted-foreground">
                    {formatListingDate(report.sentOn)}
                  </span>
                </div>
                <span className="text-body-compact text-muted-foreground">
                  {report.caseNumber
                    ? t("courtSettingsHelp_topicCase", {
                        topic: t(PROBLEM_TOPIC_LABEL[report.topic]),
                        caseNumber: report.caseNumber,
                      })
                    : t(PROBLEM_TOPIC_LABEL[report.topic])}
                </span>
                <p className="text-body-compact text-pretty wrap-break-word">{report.details}</p>
              </li>
            ))}
          </ul>
        )}
      </SettingsCard>
    </>
  );
}
