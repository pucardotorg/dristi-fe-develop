"use client";

import { useTranslations } from "next-intl";

import {
  useCourtAccountSettings,
  useCourtProfile,
} from "@/components/employee/use-court-account-settings";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsRow } from "@/components/settings/settings-row";
import { requestStatus } from "@/lib/employee/court-account-settings";

import { CourtSettingsRequestStatus } from "./court-settings-request-status";

/**
 * Who this login is, as the court's staff records hold it. Read-only: the heading carries
 * "Managed by the court" and Request a change. A change waiting for the court shows
 * under the detail it would change.
 */
export function CourtSettingsProfile() {
  const t = useTranslations();
  const profile = useCourtProfile();
  const [settings] = useCourtAccountSettings();
  const nameStatus = requestStatus(settings, "profile", "name");
  const designationStatus = requestStatus(settings, "profile", "designation");
  return (
    <SettingsCard>
      <SettingsRow label={t("courtSettingsProfile_name")} alignTop={Boolean(nameStatus)}>
        {profile.name}
        {nameStatus ? <CourtSettingsRequestStatus status={nameStatus} className="mt-1.5" /> : null}
      </SettingsRow>
      <SettingsRow
        label={t("courtSettingsProfile_designation")}
        alignTop={Boolean(designationStatus)}
      >
        {profile.designation}
        {designationStatus ? (
          <CourtSettingsRequestStatus status={designationStatus} className="mt-1.5" />
        ) : null}
      </SettingsRow>
      <SettingsRow label={t("courtSettingsProfile_username")}>{profile.username}</SettingsRow>
    </SettingsCard>
  );
}
