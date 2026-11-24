"use client";

import { useTranslations } from "next-intl";

import { useCourt } from "@/components/court/court-provider";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsEmpty } from "@/components/settings/settings-empty";
import { SettingsRow } from "@/components/settings/settings-row";
import { Button } from "@/components/ui/button";
import { formatCaseDate } from "@/lib/cases/types";
import { PROBLEM_TOPIC_LABEL } from "@/lib/citizen-settings/settings-sections";
import { SUMMONS_COURT } from "@/lib/summons/content";

import { useCitizenAccountSettings } from "./use-citizen-account-settings";
import { CitizenSettingsHelpAction } from "./citizen-settings-help-action";

/* The national legal aid helpline, toll free, as the onboarding help gives it. */
const LEGAL_AID_HELPLINE = { display: "15100", tel: "15100" } as const;

type Phone = { display: string; tel: string | null };

/** A number to call: the number, and Call where the state has supplied a real one. */
function PhoneRow({ label, phone }: { label: string; phone: Phone }) {
  const t = useTranslations();
  return (
    <SettingsRow
      label={label}
      action={
        phone.tel ? (
          <Button asChild variant="outline">
            <a href={`tel:${phone.tel}`}>{t("citizenSettingsHelp_call")}</a>
          </Button>
        ) : null
      }
    >
      <span className="tabular-nums">{phone.display}</span>
    </SettingsRow>
  );
}

type CitizenSettingsReportProps = {
  /** Free legal aid is for a party without a lawyer: the litigant, not the advocate. */
  legalAid: boolean;
};

/**
 * Where a citizen gets help: the court's help desk and, for a litigant, free legal aid,
 * by phone, for the court this deployment serves; the public support page; and the
 * problems this account reported, newest first, each with the reference to quote. Report
 * a problem sits beside the heading.
 */
export function CitizenSettingsReport({ legalAid }: CitizenSettingsReportProps) {
  const t = useTranslations();
  const { court } = useCourt();
  const contacts = SUMMONS_COURT[court];
  const [settings] = useCitizenAccountSettings();
  const reports = settings.reports;
  return (
    <>
      {/* Someone about to report a problem is the person who needs the number (owner,
          2026-11-25). */}
      <SettingsCard title={t("citizenSettingsHelp_callInstead")}>
        <PhoneRow label={t("citizenSettingsHelp_courtHelpDesk")} phone={contacts.helpline} />
        {legalAid ? (
          <>
            <PhoneRow label={t("citizenSettingsHelp_freeLegalAid")} phone={contacts.legalAid} />
            <PhoneRow
              label={t("citizenSettingsHelp_legalAidHelpline")}
              phone={LEGAL_AID_HELPLINE}
            />
          </>
        ) : null}
      </SettingsCard>

      <SettingsCard
        title={t("citizenSettingsHelp_myReports")}
        action={<CitizenSettingsHelpAction />}
        fill={reports.length === 0}
      >
        {reports.length === 0 ? (
          <SettingsEmpty title={t("citizenSettingsHelp_noReportsSent")} />
        ) : (
          <ul className="flex flex-col divide-y divide-hairline">
            {reports.map((report) => (
              <li key={report.reference} className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <span className="text-body-compact font-medium tabular-nums">
                    {report.reference}
                  </span>
                  <span className="text-caption font-normal text-muted-foreground">
                    {formatCaseDate(report.sentOn)}
                  </span>
                </div>
                <span className="text-body-compact text-muted-foreground">
                  {report.caseNumber
                    ? t("citizenSettingsHelp_topicCase", {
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
