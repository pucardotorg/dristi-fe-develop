"use client";

import { useTranslations } from "next-intl";

import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsRow } from "@/components/settings/settings-row";
import { formatCaseDate } from "@/lib/cases/types";
import { mobileDisplayValue } from "@/lib/cases/witnesses";

import { useCitizenAccountSettings, useCitizenProfile } from "./use-citizen-account-settings";
import { CitizenSettingsSecurityAction } from "./citizen-settings-security-action";

/**
 * A citizen signs in with an OTP to their mobile number; a password is optional and, once
 * set, signs them in too (REG-55, REG-56). Setting or changing it sits beside the heading:
 * it is "always available from account settings" (REG-61).
 */
export function CitizenSettingsSecurity() {
  const t = useTranslations();
  const profile = useCitizenProfile();
  const [settings] = useCitizenAccountSettings();
  const otpTo = profile.mobile
    ? t("citizenSettingsSecurity_otpToMobile", { mobile: mobileDisplayValue(profile.mobile) })
    : t("citizenSettingsSecurity_otpToYourMobile");
  return (
    <SettingsCard sectionTitle action={<CitizenSettingsSecurityAction />}>
      <SettingsRow label={t("citizenSettingsSecurity_signIn")}>
        {settings.passwordSetOn ? t("citizenSettingsSecurity_otpOrPassword") : otpTo}
      </SettingsRow>
      <SettingsRow label={t("citizenSettingsSecurity_lastChanged")}>
        {settings.passwordSetOn ? (
          formatCaseDate(settings.passwordSetOn)
        ) : (
          <span className="text-muted-foreground">{t("citizenSettingsSecurity_notSet")}</span>
        )}
      </SettingsRow>
    </SettingsCard>
  );
}
