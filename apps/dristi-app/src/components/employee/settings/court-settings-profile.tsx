"use client";

import { useTranslations } from "next-intl";

import { useCourtProfile } from "@/components/employee/use-court-account-settings";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsRow } from "@/components/settings/settings-row";

import { CourtSettingsManagedNote } from "./court-settings-managed-note";

/**
 * Who this login is, as the court's staff records hold it. View-only, with no request to
 * change it (design review, 2026-11-20: "a view-only thing. There's no request change").
 */
export function CourtSettingsProfile() {
  const t = useTranslations();
  const profile = useCourtProfile();
  return (
    <SettingsCard sectionTitle note={<CourtSettingsManagedNote />}>
      <SettingsRow label={t("courtSettingsProfile_name")}>{profile.name}</SettingsRow>
      <SettingsRow label={t("courtSettingsProfile_designation")}>{profile.designation}</SettingsRow>
      <SettingsRow label={t("courtSettingsProfile_username")}>{profile.username}</SettingsRow>
    </SettingsCard>
  );
}
