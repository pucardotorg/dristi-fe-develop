"use client";

import * as React from "react";
import { Undo2Icon } from "lucide-react";
import { useTranslations } from "next-intl";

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
import { formatCaseDate } from "@/lib/cases/types";
import { withdrawDetailsChange, type DetailsChangeStatus } from "@/lib/citizen-settings/account";
import { todayIso } from "@/lib/filing/format";

import { focusCitizenSettingsHeading } from "./citizen-settings-heading";
import { useCitizenAccountSettings } from "./use-citizen-account-settings";

type AdvocateSettingsDetailsStatusProps = {
  status: DetailsChangeStatus;
};

/**
 * At the top of the Profile card: the request waiting for the court, said plainly, with the
 * day it went and Withdraw; each detail it would change shows its new value in its own row
 * below (owner, 9 Dec 2026, stakeholder review A4). Or the day the court last made a change.
 */
export function AdvocateSettingsDetailsStatus({ status }: AdvocateSettingsDetailsStatusProps) {
  const t = useTranslations();
  const [, update] = useCitizenAccountSettings();
  const [asking, setAsking] = React.useState(false);
  const withdrawn = React.useRef(false);
  if (status.state === "changed") {
    return (
      <p className="pb-4 text-caption font-normal text-muted-foreground">
        {t("advocateSettingsDetailsStatus_changedOnDate", { date: formatCaseDate(status.on) })}
      </p>
    );
  }
  const { change } = status;
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-hairline bg-surface-sunken px-4 py-3">
        <p className="text-body-compact font-semibold">
          {t("advocateSettingsDetailsStatus_changesSentForApproval")}
        </p>
        <Badge variant="warning">{t("advocateSettingsDetailsStatus_waitingForApproval")}</Badge>
        <span className="flex flex-wrap items-center gap-x-3 sm:ml-auto">
          <span className="text-caption text-muted-foreground tabular-nums">
            {t("advocateSettingsDetailsStatus_sentOnDate", {
              date: formatCaseDate(change.sentOn),
            })}
          </span>
          <Button
            type="button"
            variant="link"
            size="xs"
            className="h-auto px-0"
            onClick={() => setAsking(true)}
          >
            {t("advocateSettingsDetailsStatus_withdraw")}
          </Button>
        </span>
      </div>

      {/* Asked first: a withdrawn request has to be sent again from the start
          (stakeholder review C3, 9 Dec 2026). */}
      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            if (!withdrawn.current) return;
            event.preventDefault();
            withdrawn.current = false;
            focusCitizenSettingsHeading();
          }}
        >
          {/* pb-2: with no description, 24px above and below the mark and question, so the
              pair sits in the middle of the white band, not high in it (Mohit, 9 Dec 2026). */}
          <AlertDialogHeader className="pb-2">
            <ConfirmMark danger icon={Undo2Icon} />
            {/* No description under it, so the title centres on the mark instead of sitting
                in the description's row above it. */}
            <AlertDialogTitle className="sm:row-span-2 sm:self-center">
              {t("advocateSettingsDetailsStatus_withdrawThisRequestQuestion")}
            </AlertDialogTitle>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common_cancel")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                withdrawn.current = true;
                update((current) => withdrawDetailsChange(current, change.id, todayIso()));
                notify.success(t("advocateSettingsDetailsStatus_requestWithdrawn"));
              }}
            >
              {t("advocateSettingsDetailsStatus_withdraw")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
