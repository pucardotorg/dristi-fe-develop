"use client";

import { useTranslations } from "next-intl";

import { notify } from "@/components/feedback";
import { useProfile } from "@/components/shell/profile";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsRow } from "@/components/settings/settings-row";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCaseDate } from "@/lib/cases/types";
import { advocateProfileState, withdrawAdvocateRequest } from "@/lib/citizen-settings/account";
import { todayIso } from "@/lib/filing/format";

import { focusCitizenSettingsHeading } from "./citizen-settings-heading";
import { useCitizenAccountSettings } from "./use-citizen-account-settings";
import { CitizenSettingsAccountTypeAction } from "./citizen-settings-account-type-action";

/**
 * Which profiles this account holds. One mobile number can hold a litigant and an
 * advocate profile (REG-24); the advocate one is asked for here, with the Bar details the
 * court checks, and waits for its approval (REG-21–23). Request and Switch sit beside the
 * heading; a request waiting shows under the advocate profile, with Withdraw.
 */
export function CitizenSettingsAccountType() {
  const t = useTranslations();
  const { advocateProfileAvailable } = useProfile();
  const [settings, update] = useCitizenAccountSettings();
  const advocate = advocateProfileState(settings, advocateProfileAvailable);

  return (
    <SettingsCard sectionTitle action={<CitizenSettingsAccountTypeAction />}>
      <SettingsRow label={t("citizenSettingsAccountType_profileInUse")}>
        {t("citizenSettingsAccountType_litigant")}
      </SettingsRow>
      <SettingsRow
        label={t("citizenSettingsAccountType_advocateProfile")}
        alignTop={advocate.state === "pending"}
      >
        {advocate.state === "none" ? (
          <span className="text-muted-foreground">
            {t("citizenSettingsAccountType_notRequested")}
          </span>
        ) : advocate.state === "approved" ? (
          <span className="flex flex-wrap items-center gap-2">
            <Badge variant="success">{t("citizenSettingsAccountType_approved")}</Badge>
            {advocate.on ? (
              <span className="text-body-compact text-muted-foreground">
                {formatCaseDate(advocate.on)}
              </span>
            ) : null}
          </span>
        ) : (
          <>
            <span className="tabular-nums">
              {t("citizenSettingsAccountType_barNumber", {
                barNumber: advocate.request.barNumber,
              })}
            </span>
            <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-caption font-normal text-muted-foreground">
              <Badge variant="warning">{t("citizenSettingsAccountType_waitingForApproval")}</Badge>
              <span>
                {t("citizenSettingsAccountType_sentOnDate", {
                  date: formatCaseDate(advocate.request.sentOn),
                })}
              </span>
              <Button
                type="button"
                variant="link"
                size="xs"
                className="h-auto px-0"
                onClick={() => {
                  update((current) => withdrawAdvocateRequest(current, todayIso()));
                  notify.success(t("citizenSettingsAccountType_requestWithdrawn"));
                  focusCitizenSettingsHeading();
                }}
              >
                {t("citizenSettingsAccountType_withdraw")}
              </Button>
            </span>
          </>
        )}
      </SettingsRow>
    </SettingsCard>
  );
}
