"use client";

import { LockIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsRow } from "@/components/settings/settings-row";
import { formatCaseDate } from "@/lib/cases/types";
import { mobileDisplayValue } from "@/lib/cases/witnesses";

import { useCitizenAccountSettings, useCitizenProfile } from "./use-citizen-account-settings";
import { CitizenSettingsSecurityAction } from "./citizen-settings-security-action";

/**
 * A citizen signs in with an OTP to their mobile number; a password is optional and, once
 * set, signs them in too (REG-55, REG-56). Both ways are listed, the password even before
 * it is set (Abhiram, 2026-12-01), each on its own row. Setting or changing the password
 * sits at the card's foot, where every Settings card keeps its action (owner, 2026-12-01):
 * it is "always available from account settings" (REG-61). The mobile
 * number can't change here: no PRD rule says how (REG-07 makes it the account's key).
 */
export function CitizenSettingsSecurity() {
  const t = useTranslations();
  const profile = useCitizenProfile();
  const [settings] = useCitizenAccountSettings();
  return (
    <SettingsCard sectionTitle action={<CitizenSettingsSecurityAction />}>
      <SettingsRow
        label={t("citizenSettingsSecurity_oneTimeCode")}
        action={
          <span className="flex items-center gap-1.5 text-caption font-normal text-muted-foreground">
            <LockIcon aria-hidden className="size-3.5 shrink-0" />
            {t("citizenSettingsSecurity_cantBeChanged")}
          </span>
        }
      >
        <span className="tabular-nums">
          {profile.mobile
            ? mobileDisplayValue(profile.mobile)
            : t("citizenSettingsSecurity_yourMobileNumber")}
        </span>
      </SettingsRow>
      <SettingsRow
        label={t("citizenSettingsSecurity_password")}
        description={
          settings.passwordSetOn
            ? t("citizenSettingsSecurity_lastChangedOn", {
                date: formatCaseDate(settings.passwordSetOn),
              })
            : undefined
        }
      >
        {settings.passwordSetOn ? (
          t("citizenSettingsSecurity_set")
        ) : (
          <span className="text-muted-foreground">{t("citizenSettingsSecurity_notSet")}</span>
        )}
      </SettingsRow>
    </SettingsCard>
  );
}
