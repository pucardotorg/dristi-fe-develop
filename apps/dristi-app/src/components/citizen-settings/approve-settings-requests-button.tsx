"use client";

import { BadgeCheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { notify } from "@/components/feedback";
import { useProfile } from "@/components/shell/profile";
import { Button } from "@/components/ui/button";
import {
  approveAdvocateRequest,
  approveApprovalChanges,
  hasPendingApprovals,
} from "@/lib/citizen-settings/account";
import { todayIso } from "@/lib/filing/format";

import {
  saveAccountName,
  useAdvocateBarDetails,
  useCitizenAccountSettings,
} from "./use-citizen-account-settings";

/**
 * The sandbox stands in for the court: approve what this account sent from Settings and
 * is waiting on — an advocate profile, a new name, new Bar details. Shown only while
 * something waits, as on the court side's Demo settings.
 */
export function ApproveSettingsRequestsButton() {
  const t = useTranslations();
  const { enableAdvocateProfile } = useProfile();
  const [settings, update] = useCitizenAccountSettings();
  const bar = useAdvocateBarDetails();
  if (!hasPendingApprovals(settings)) return null;
  return (
    <Button
      variant="ghost"
      className="w-full justify-start font-normal text-muted-foreground"
      onClick={() => {
        const today = todayIso();
        const profileWaiting = settings.advocateRequest?.status === "pending";
        const approved = approveApprovalChanges(
          approveAdvocateRequest(settings, today),
          bar.barNumber,
          today,
        );
        update(() => approved.settings);
        if (profileWaiting) enableAdvocateProfile();
        if (approved.name) saveAccountName(approved.name);
        notify.success(t("approveSettingsRequestsButton_settingsRequestsApproved"));
      }}
    >
      <BadgeCheckIcon aria-hidden />
      <span className="flex-1 text-left">
        {t("approveSettingsRequestsButton_approveSettingsRequests")}
      </span>
    </Button>
  );
}
