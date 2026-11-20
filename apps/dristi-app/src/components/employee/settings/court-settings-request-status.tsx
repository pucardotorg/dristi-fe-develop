"use client";

import { useTranslations } from "next-intl";

import { useCourtAccountSettings } from "@/components/employee/use-court-account-settings";
import { notify } from "@/components/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { withdrawRequest, type RequestStatus } from "@/lib/employee/court-account-settings";
import { formatListingDate } from "@/lib/employee/hearings";
import { todayIsoDay } from "@/lib/employee/sign-process";
import { cn } from "@/lib/utils";

import { focusCourtSettingsHeading } from "./court-settings-heading";

type CourtSettingsRequestStatusProps = {
  status: RequestStatus;
  className?: string;
};

/**
 * One line under what a request would change: a change waiting for the court, with
 * Withdraw, or the day the court made it.
 */
export function CourtSettingsRequestStatus({ status, className }: CourtSettingsRequestStatusProps) {
  const t = useTranslations();
  const [, update] = useCourtAccountSettings();
  if (status.state === "changed") {
    return (
      <p className={cn("text-caption text-muted-foreground", className)}>
        {t("courtSettingsRequestStatus_changedOnDate", { date: formatListingDate(status.on) })}
      </p>
    );
  }
  const { request } = status;
  const date = formatListingDate(request.sentOn);
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-muted-foreground",
        className,
      )}
    >
      <Badge variant="warning">{t("courtSettingsRequestStatus_changeRequested")}</Badge>
      <span className="wrap-break-word">
        {request.kind === "profile"
          ? t("courtSettingsRequestStatus_toValueSentOnDate", { value: request.value, date })
          : t("courtSettingsRequestStatus_valueSentOnDate", { value: request.value, date })}
      </span>
      <Button
        type="button"
        variant="link"
        size="xs"
        className="h-auto px-0"
        onClick={() => {
          update((current) => withdrawRequest(current, request.id, todayIsoDay()));
          notify.success(t("courtSettingsRequestStatus_requestWithdrawn"));
          focusCourtSettingsHeading();
        }}
      >
        {t("courtSettingsRequestStatus_withdraw")}
      </Button>
    </div>
  );
}
