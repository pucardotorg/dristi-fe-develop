"use client";

import * as React from "react";
import { LockIcon, PencilIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsRow } from "@/components/settings/settings-row";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { mobileDisplayValue } from "@/lib/cases/witnesses";
import { detailsChangeStatus } from "@/lib/citizen-settings/account";

import { AdvocateSettingsDetailsDialog } from "./advocate-settings-details-dialog";
import { AdvocateSettingsDetailsStatus } from "./advocate-settings-details-status";
import { AdvocateSettingsRequested } from "./advocate-settings-requested";
import { CitizenSettingsEmailDialog } from "./citizen-settings-email-dialog";
import { CitizenSettingsNotAdded } from "./citizen-settings-not-added";
import {
  useAdvocateBarDetails,
  useCitizenAccountSettings,
  useCitizenProfile,
} from "./use-citizen-account-settings";

/**
 * Who the advocate is, on one card with one way to change it (design review,
 * 2026-11-20). The name, Bar registration number and Bar Council ID card are what the
 * court approved the profile on, so they change together, by one request; the email has
 * its own pencil and window and saves straight away (owner, 9 Dec 2026); the mobile number
 * does not change here for now.
 */
export function AdvocateSettingsProfile() {
  const t = useTranslations();
  const profile = useCitizenProfile();
  const bar = useAdvocateBarDetails();
  const [settings] = useCitizenAccountSettings();
  const [editing, setEditing] = React.useState(false);
  const [editingEmail, setEditingEmail] = React.useState(false);
  const status = detailsChangeStatus(settings);
  /* What the waiting request would change, shown in each detail's own row. */
  const waiting = status?.state === "pending" ? status.change : undefined;

  return (
    <>
      <SettingsCard
        sectionTitle
        note={
          <>
            <LockIcon aria-hidden className="size-3.5 shrink-0" />
            {t("advocateSettingsProfile_courtApprovesNameAndBarDetails")}
          </>
        }
        action={
          <Button type="button" onClick={() => setEditing(true)}>
            {t("advocateSettingsProfile_editAccountDetails")}
          </Button>
        }
      >
        {status ? <AdvocateSettingsDetailsStatus status={status} /> : null}
        <SettingsRow label={t("advocateSettingsProfile_fullName")}>
          {profile.name}
          <AdvocateSettingsRequested value={waiting?.name} />
        </SettingsRow>
        <SettingsRow label={t("advocateSettingsProfile_barRegistrationNo")}>
          <span className="tabular-nums">{bar.barNumber}</span>
          <AdvocateSettingsRequested value={waiting?.barNumber} />
        </SettingsRow>
        <SettingsRow label={t("advocateSettingsProfile_barCouncilIdCard")}>
          {bar.barIdFileName || t("advocateSettingsProfile_onFile")}
          <AdvocateSettingsRequested value={waiting?.barIdFileName} />
        </SettingsRow>
        <SettingsRow label={t("advocateSettingsProfile_verification")}>
          <Badge variant="success">{t("advocateSettingsProfile_approved")}</Badge>
        </SettingsRow>
        <SettingsRow
          label={t("advocateSettingsProfile_mobileNumber")}
          description={t("advocateSettingsProfile_usedToSignIn")}
        >
          <span className="tabular-nums">{mobileDisplayValue(profile.mobile)}</span>
        </SettingsRow>
        <SettingsRow
          label={t("advocateSettingsProfile_email")}
          action={
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t("advocateSettingsProfile_editEmail")}
              onClick={() => setEditingEmail(true)}
            >
              <PencilIcon aria-hidden />
            </Button>
          }
        >
          {profile.email || <CitizenSettingsNotAdded />}
        </SettingsRow>
      </SettingsCard>

      <AdvocateSettingsDetailsDialog open={editing} onOpenChange={setEditing} />
      <CitizenSettingsEmailDialog open={editingEmail} onOpenChange={setEditingEmail} />
    </>
  );
}
