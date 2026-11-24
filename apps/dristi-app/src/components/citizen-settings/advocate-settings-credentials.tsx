"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsRow } from "@/components/settings/settings-row";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { changeStatus, pendingChange } from "@/lib/citizen-settings/account";

import { AdvocateSettingsChangeDialog } from "./advocate-settings-change-dialog";
import { AdvocateSettingsChangeStatus } from "./advocate-settings-change-status";
import { useAdvocateBarDetails, useCitizenAccountSettings } from "./use-citizen-account-settings";
import { AdvocateSettingsManagedNote } from "./advocate-settings-managed-note";

/**
 * The Bar details the advocate profile was approved on (REG-13, REG-14, REG-21–23). The
 * court holds them: a new number or ID card goes to it and shows under the detail until
 * approved. One change to them waits at a time.
 */
export function AdvocateSettingsCredentials() {
  const t = useTranslations();
  const [settings] = useCitizenAccountSettings();
  const bar = useAdvocateBarDetails();
  const [editing, setEditing] = React.useState<"bar-number" | "bar-id" | null>(null);
  const close = (open: boolean) => {
    if (!open) setEditing(null);
  };
  const numberStatus = changeStatus(settings, "bar-number");
  const cardStatus = changeStatus(settings, "bar-id");
  const waiting = Boolean(pendingChange(settings, "bar"));

  return (
    <>
      <SettingsCard note={<AdvocateSettingsManagedNote />}>
        <SettingsRow
          label={t("advocateSettingsCredentials_barRegistrationNo")}
          alignTop={Boolean(numberStatus)}
          action={
            waiting ? null : (
              <Button type="button" variant="outline" onClick={() => setEditing("bar-number")}>
                {t("advocateSettingsCredentials_requestChange")}
              </Button>
            )
          }
        >
          <span className="tabular-nums">{bar.barNumber}</span>
          {numberStatus ? (
            <AdvocateSettingsChangeStatus status={numberStatus} className="mt-1.5" />
          ) : null}
        </SettingsRow>
        <SettingsRow
          label={t("advocateSettingsCredentials_barCouncilId")}
          alignTop={Boolean(cardStatus)}
          action={
            waiting ? null : (
              <Button type="button" variant="outline" onClick={() => setEditing("bar-id")}>
                {t("advocateSettingsCredentials_replace")}
              </Button>
            )
          }
        >
          {bar.barIdFileName || t("advocateSettingsCredentials_onFile")}
          {cardStatus ? (
            <AdvocateSettingsChangeStatus status={cardStatus} className="mt-1.5" />
          ) : null}
        </SettingsRow>
        <SettingsRow label={t("advocateSettingsCredentials_verification")}>
          <Badge variant="success">{t("advocateSettingsCredentials_approved")}</Badge>
        </SettingsRow>
      </SettingsCard>

      <AdvocateSettingsChangeDialog
        kind="bar-number"
        current={bar.barNumber}
        open={editing === "bar-number"}
        onOpenChange={close}
      />
      <AdvocateSettingsChangeDialog
        kind="bar-id"
        current=""
        open={editing === "bar-id"}
        onOpenChange={close}
      />
    </>
  );
}
