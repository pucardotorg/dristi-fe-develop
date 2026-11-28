"use client";

import { useTranslations } from "next-intl";

import { useCourtAccountSettings } from "@/components/employee/use-court-account-settings";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsRow } from "@/components/settings/settings-row";
import { formatListingDate } from "@/lib/employee/hearings";
import { CourtSettingsSecurityAction } from "./court-settings-security-action";

/**
 * A court login signs in with a username and password; the first password is emailed
 * (REG-32, REG-33). Changing it, from the heading, keeps the citizen side's rules
 * (REG-40–44).
 */
export function CourtSettingsSecurity() {
  const t = useTranslations();
  const [settings] = useCourtAccountSettings();
  return (
    <SettingsCard sectionTitle action={<CourtSettingsSecurityAction />}>
      <SettingsRow label={t("courtSettingsSecurity_signIn")}>
        {t("courtSettingsSecurity_usernameAndPassword")}
      </SettingsRow>
      <SettingsRow label={t("courtSettingsSecurity_lastChanged")}>
        {settings.passwordChangedOn ? (
          formatListingDate(settings.passwordChangedOn)
        ) : (
          <span className="text-muted-foreground">{t("courtSettingsSecurity_never")}</span>
        )}
      </SettingsRow>
    </SettingsCard>
  );
}
