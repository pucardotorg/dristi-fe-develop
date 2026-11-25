"use client";

import { useTranslations } from "next-intl";

import { notify } from "@/components/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCaseDate } from "@/lib/cases/types";
import { withdrawDetailsChange, type DetailsChangeStatus } from "@/lib/citizen-settings/account";
import { todayIso } from "@/lib/filing/format";

import { focusCitizenSettingsHeading } from "./citizen-settings-heading";
import { useCitizenAccountSettings } from "./use-citizen-account-settings";

type AdvocateSettingsDetailsStatusProps = {
  status: DetailsChangeStatus;
};

/**
 * At the top of the Profile card: the one request waiting for the court, every detail it
 * would change, with Withdraw; or the day the court last made a change.
 */
export function AdvocateSettingsDetailsStatus({ status }: AdvocateSettingsDetailsStatusProps) {
  const t = useTranslations();
  const [, update] = useCitizenAccountSettings();
  if (status.state === "changed") {
    return (
      <p className="pb-4 text-caption font-normal text-muted-foreground">
        {t("advocateSettingsDetailsStatus_changedOnDate", { date: formatCaseDate(status.on) })}
      </p>
    );
  }
  const { change } = status;
  const parts = [
    change.name ? t("advocateSettingsDetailsStatus_nameTo", { value: change.name }) : null,
    change.barNumber
      ? t("advocateSettingsDetailsStatus_barNumberTo", { value: change.barNumber })
      : null,
    change.barIdFileName ? t("advocateSettingsDetailsStatus_newBarCouncilIdCard") : null,
  ].filter((part): part is string => part !== null);
  return (
    <div className="flex flex-col gap-2 pb-4">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption font-normal text-muted-foreground">
        <Badge variant="warning">{t("advocateSettingsDetailsStatus_waitingForTheCourt")}</Badge>
        {t("advocateSettingsDetailsStatus_sentOnDate", { date: formatCaseDate(change.sentOn) })}
        <Button
          type="button"
          variant="link"
          size="xs"
          className="h-auto px-0"
          onClick={() => {
            update((current) => withdrawDetailsChange(current, change.id, todayIso()));
            notify.success(t("advocateSettingsDetailsStatus_requestWithdrawn"));
            focusCitizenSettingsHeading();
          }}
        >
          {t("advocateSettingsDetailsStatus_withdraw")}
        </Button>
      </div>
      <p className="text-body-compact wrap-break-word">{parts.join(" · ")}</p>
    </div>
  );
}
