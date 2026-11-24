"use client";

import { useTranslations } from "next-intl";

import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsRow } from "@/components/settings/settings-row";

import { useCitizenProfile } from "./use-citizen-account-settings";
import { AdvocateSettingsProfilesAction } from "./advocate-settings-profiles-action";

/**
 * The two profiles one mobile number holds (REG-24): the advocate one in use, and the
 * litigant one the same person files their own cases from. Switch sits beside the heading.
 */
export function AdvocateSettingsProfiles() {
  const t = useTranslations();
  const profile = useCitizenProfile();
  return (
    <SettingsCard action={<AdvocateSettingsProfilesAction />}>
      <SettingsRow label={t("advocateSettingsProfiles_profileInUse")}>
        {t("advocateSettingsProfiles_advocate")}
      </SettingsRow>
      <SettingsRow label={t("advocateSettingsProfiles_litigantProfile")}>
        {profile.name}
      </SettingsRow>
    </SettingsCard>
  );
}
