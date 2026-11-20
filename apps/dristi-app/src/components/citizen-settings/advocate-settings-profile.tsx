"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsRow } from "@/components/settings/settings-row";
import { Button } from "@/components/ui/button";
import { changeStatus, pendingChange } from "@/lib/citizen-settings/account";
import { addressLine } from "@/lib/vakalatnama/format";

import { AdvocateSettingsChangeDialog } from "./advocate-settings-change-dialog";
import { AdvocateSettingsChangeStatus } from "./advocate-settings-change-status";
import { CitizenSettingsAddressDialog } from "./citizen-settings-address-dialog";
import { CitizenSettingsContactRows } from "./citizen-settings-contact-rows";
import { CitizenSettingsNotAdded } from "./citizen-settings-not-added";
import { useCitizenAccountSettings, useCitizenProfile } from "./use-citizen-account-settings";

/**
 * Who the advocate is. The name comes from the Bar register, so a change to it goes to
 * the court (REG-18) and shows under it until approved; the mobile number, email and
 * chamber address change in place.
 */
export function AdvocateSettingsProfile() {
  const t = useTranslations();
  const profile = useCitizenProfile();
  const [settings] = useCitizenAccountSettings();
  const [editing, setEditing] = React.useState<"name" | "chamber" | null>(null);
  const close = (open: boolean) => {
    if (!open) setEditing(null);
  };
  const nameStatus = changeStatus(settings, "name");
  const nameWaiting = Boolean(pendingChange(settings, "name"));

  return (
    <>
      <SettingsCard>
        <SettingsRow
          label={t("advocateSettingsProfile_fullName")}
          alignTop={Boolean(nameStatus)}
          description={
            nameStatus ? undefined : t("advocateSettingsProfile_changesNeedTheCourtsApproval")
          }
          action={
            nameWaiting ? null : (
              <Button type="button" variant="outline" onClick={() => setEditing("name")}>
                {t("advocateSettingsProfile_requestChange")}
              </Button>
            )
          }
        >
          {profile.name}
          {nameStatus ? (
            <AdvocateSettingsChangeStatus status={nameStatus} className="mt-1.5" />
          ) : null}
        </SettingsRow>
        <CitizenSettingsContactRows />
        <SettingsRow
          label={t("advocateSettingsProfile_chamberAddress")}
          action={
            <Button type="button" variant="outline" onClick={() => setEditing("chamber")}>
              {settings.chamberAddress
                ? t("advocateSettingsProfile_edit")
                : t("advocateSettingsProfile_add")}
            </Button>
          }
        >
          {settings.chamberAddress ? (
            addressLine(settings.chamberAddress)
          ) : (
            <CitizenSettingsNotAdded />
          )}
        </SettingsRow>
      </SettingsCard>

      <AdvocateSettingsChangeDialog
        kind="name"
        current={profile.name}
        open={editing === "name"}
        onOpenChange={close}
      />
      <CitizenSettingsAddressDialog
        field="chamberAddress"
        open={editing === "chamber"}
        onOpenChange={close}
      />
    </>
  );
}
