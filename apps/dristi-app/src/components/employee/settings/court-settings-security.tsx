"use client";

import { useTranslations } from "next-intl";

import {
  useCourtAccountSettings,
  useCourtProfile,
} from "@/components/employee/use-court-account-settings";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsRow } from "@/components/settings/settings-row";
import { formatListingDate } from "@/lib/employee/hearings";
import { CourtSettingsSecurityAction } from "./court-settings-security-action";

/**
 * A court login signs in with a username and password; the first password is emailed
 * (REG-32, REG-33). One row each, as the advocate's sign-in methods are (Abhiram,
 * 2026-12-01): the username shown, and the password, with Change password at the card's
 * foot where every Settings card keeps its action (owner, 2026-12-01).
 * Changing it keeps the citizen side's rules (REG-40–44).
 */
export function CourtSettingsSecurity() {
  const t = useTranslations();
  const profile = useCourtProfile();
  const [settings] = useCourtAccountSettings();
  return (
    <SettingsCard sectionTitle action={<CourtSettingsSecurityAction />}>
      <SettingsRow label={t("courtSettingsSecurity_username")}>{profile.username}</SettingsRow>
      <SettingsRow
        label={t("courtSettingsSecurity_password")}
        description={
          settings.passwordChangedOn
            ? t("courtSettingsSecurity_lastChangedOn", {
                date: formatListingDate(settings.passwordChangedOn),
              })
            : t("courtSettingsSecurity_neverChanged")
        }
      >
        {t("courtSettingsSecurity_set")}
      </SettingsRow>
    </SettingsCard>
  );
}
