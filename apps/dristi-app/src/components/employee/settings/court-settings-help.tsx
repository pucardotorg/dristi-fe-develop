"use client";

import { useTranslations } from "next-intl";

import { useCourtAccountSettings } from "@/components/employee/use-court-account-settings";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsLinkRow } from "@/components/settings/settings-link-row";
import { PROBLEM_TOPIC_LABEL } from "@/lib/employee/court-settings";
import { formatListingDate } from "@/lib/employee/hearings";

/**
 * The public support page, and the problems this login reported, newest first, each
 * with the reference to quote. Report a problem sits beside the heading.
 */
export function CourtSettingsHelp() {
  const t = useTranslations();
  const [settings] = useCourtAccountSettings();
  const reports = settings.reports;
  return (
    <>
      <SettingsCard>
        <SettingsLinkRow href="/support" title={t("courtSettingsHelp_supportPage")} />
      </SettingsCard>

      <SettingsCard title={t("courtSettingsHelp_myReports")}>
        {reports.length === 0 ? (
          <p className="text-body-compact text-muted-foreground">
            {t("courtSettingsHelp_noReportsSent")}
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-hairline">
            {reports.map((report) => (
              <li key={report.reference} className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <span className="text-body font-medium tabular-nums">{report.reference}</span>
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
