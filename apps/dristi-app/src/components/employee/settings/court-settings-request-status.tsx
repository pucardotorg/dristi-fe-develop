"use client";

import * as React from "react";
import { Undo2Icon } from "lucide-react";
import { useTranslations } from "next-intl";

import { useCourtAccountSettings } from "@/components/employee/use-court-account-settings";
import { ConfirmMark, notify } from "@/components/feedback";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
 * At the top of the card a request would change: the request waiting for the court, said
 * plainly, with the day it went and Withdraw; what should change; and the reason, opened
 * when wanted (stakeholder review C1/C2, 9 Dec 2026: the same as the advocate's Profile).
 * Or the day the court made the change.
 */
export function CourtSettingsRequestStatus({ status, className }: CourtSettingsRequestStatusProps) {
  const t = useTranslations();
  const [, update] = useCourtAccountSettings();
  const [asking, setAsking] = React.useState(false);
  const [showReason, setShowReason] = React.useState(false);
  const withdrawn = React.useRef(false);
  const reasonId = React.useId();
  if (status.state === "changed") {
    return (
      <p className={cn("text-caption text-muted-foreground", className)}>
        {t("courtSettingsRequestStatus_changedOnDate", { date: formatListingDate(status.on) })}
      </p>
    );
  }
  const { request } = status;
  return (
    <>
      <div
        className={cn(
          "flex flex-col gap-3 rounded-lg border border-hairline bg-surface-sunken px-4 py-3",
          className,
        )}
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="text-body-compact font-semibold">
            {t("courtSettingsRequestStatus_changeSentForApproval")}
          </p>
          <Badge variant="warning">{t("courtSettingsRequestStatus_waitingForApproval")}</Badge>
          <span className="flex flex-wrap items-center gap-x-3 sm:ml-auto">
            <span className="text-caption text-muted-foreground tabular-nums">
              {t("courtSettingsRequestStatus_sentOnDate", {
                date: formatListingDate(request.sentOn),
              })}
            </span>
            <Button
              type="button"
              variant="link"
              size="xs"
              className="h-auto px-0"
              onClick={() => setAsking(true)}
            >
              {t("courtSettingsRequestStatus_withdraw")}
            </Button>
          </span>
        </div>
        <dl className="grid gap-x-6 gap-y-2 text-body-compact sm:grid-cols-[11rem_minmax(0,1fr)]">
          <dt className="text-muted-foreground">
            {t("courtSettingsRequestStatus_whatShouldChange")}
          </dt>
          <dd className="wrap-break-word">{request.value}</dd>
          {request.reason ? (
            <>
              <dt className="text-muted-foreground">{t("courtSettingsRequestStatus_reason")}</dt>
              <dd className="flex flex-col items-start gap-1">
                {showReason ? (
                  <p id={reasonId} className="wrap-break-word">
                    {request.reason}
                  </p>
                ) : null}
                <Button
                  type="button"
                  variant="link"
                  size="xs"
                  className="h-auto px-0"
                  aria-expanded={showReason}
                  aria-controls={showReason ? reasonId : undefined}
                  onClick={() => setShowReason((open) => !open)}
                >
                  {showReason
                    ? t("courtSettingsRequestStatus_hideReason")
                    : t("courtSettingsRequestStatus_showReason")}
                </Button>
              </dd>
            </>
          ) : null}
        </dl>
      </div>

      {/* Asked first: a withdrawn request has to be written again from the start
          (stakeholder review C3, 9 Dec 2026). */}
      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            if (!withdrawn.current) return;
            event.preventDefault();
            withdrawn.current = false;
            focusCourtSettingsHeading();
          }}
        >
          <AlertDialogHeader>
            <ConfirmMark danger icon={Undo2Icon} />
            <AlertDialogTitle>
              {t("courtSettingsRequestStatus_withdrawThisRequestQuestion")}
            </AlertDialogTitle>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common_cancel")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                withdrawn.current = true;
                update((current) => withdrawRequest(current, request.id, todayIsoDay()));
                notify.success(t("courtSettingsRequestStatus_requestWithdrawn"));
              }}
            >
              {t("courtSettingsRequestStatus_withdraw")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
