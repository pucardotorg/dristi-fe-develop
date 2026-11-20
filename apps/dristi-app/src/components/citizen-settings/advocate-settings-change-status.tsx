"use client";

import { useTranslations } from "next-intl";

import { notify } from "@/components/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCaseDate } from "@/lib/cases/types";
import { withdrawApprovalChange, type ChangeStatus } from "@/lib/citizen-settings/account";
import { todayIso } from "@/lib/filing/format";
import { cn } from "@/lib/utils";

import { focusCitizenSettingsHeading } from "./citizen-settings-heading";
import { useCitizenAccountSettings } from "./use-citizen-account-settings";

type AdvocateSettingsChangeStatusProps = {
  status: ChangeStatus;
  className?: string;
};

/**
 * One line under what a change would alter: a change waiting for the court, with
 * Withdraw, or the day the court made it.
 */
export function AdvocateSettingsChangeStatus({
  status,
  className,
}: AdvocateSettingsChangeStatusProps) {
  const t = useTranslations();
  const [, update] = useCitizenAccountSettings();
  if (status.state === "changed") {
    return (
      <p className={cn("text-caption font-normal text-muted-foreground", className)}>
        {t("advocateSettingsChangeStatus_changedOnDate", { date: formatCaseDate(status.on) })}
      </p>
    );
  }
  const { change } = status;
  const date = formatCaseDate(change.sentOn);
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-2 gap-y-1 text-caption font-normal text-muted-foreground",
        className,
      )}
    >
      <Badge variant="warning">{t("advocateSettingsChangeStatus_waitingForApproval")}</Badge>
      <span className="wrap-break-word">
        {change.value
          ? t("advocateSettingsChangeStatus_toValueSentOnDate", { value: change.value, date })
          : t("advocateSettingsChangeStatus_newCardSentOnDate", { date })}
      </span>
      <Button
        type="button"
        variant="link"
        size="xs"
        className="h-auto px-0"
        onClick={() => {
          update((current) => withdrawApprovalChange(current, change.id, todayIso()));
          notify.success(t("advocateSettingsChangeStatus_changeWithdrawn"));
          focusCitizenSettingsHeading();
        }}
      >
        {t("advocateSettingsChangeStatus_withdraw")}
      </Button>
    </div>
  );
}
