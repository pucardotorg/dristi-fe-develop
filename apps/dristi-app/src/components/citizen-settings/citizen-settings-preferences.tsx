"use client";

import { useTranslations } from "next-intl";

import { notify } from "@/components/feedback";
import { useLocale } from "@/components/shell/locale";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsControlRow } from "@/components/settings/settings-control-row";
import { SegmentedControl, SegmentedControlItem } from "@/components/ui/segmented-control";
import { Switch } from "@/components/ui/switch";
import { mobileDisplayValue } from "@/lib/cases/witnesses";
import { LANGUAGE_NAME } from "@/lib/locale-config";
import type { Locale } from "@/lib/onboarding/content";

import { useCitizenAccountSettings, useCitizenProfile } from "./use-citizen-account-settings";

/**
 * This account's own choices:
 * - Language: English and the deployment's second language, the top bar's switch.
 * - Updates by SMS and by email. No PRD sets them per trigger yet, so one switch each,
 *   at the number and address in Profile. Email has nothing to send to until one is added.
 */
export function CitizenSettingsPreferences() {
  const t = useTranslations();
  const { locale, setLocale, secondLanguage } = useLocale();
  const profile = useCitizenProfile();
  const [settings, update] = useCitizenAccountSettings();
  const languages: readonly Locale[] = ["en", secondLanguage];
  const emailOn = settings.emailUpdates && Boolean(profile.email);
  return (
    <SettingsCard>
      <SettingsControlRow title={t("citizenSettingsPreferences_language")}>
        <SegmentedControl
          type="single"
          className="w-fit"
          value={locale}
          onValueChange={(value) => {
            const chosen = languages.find((language) => language === value);
            if (chosen) setLocale(chosen);
          }}
          aria-label={t("citizenSettingsPreferences_language")}
        >
          {languages.map((language) => (
            <SegmentedControlItem key={language} value={language} lang={language}>
              {LANGUAGE_NAME[language]}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
      </SettingsControlRow>
      <SettingsControlRow
        title={t("citizenSettingsPreferences_smsUpdates")}
        description={profile.mobile ? mobileDisplayValue(profile.mobile) : undefined}
      >
        <Switch
          checked={settings.smsUpdates}
          aria-label={t("citizenSettingsPreferences_smsUpdates")}
          onCheckedChange={(checked) => {
            update((current) => ({ ...current, smsUpdates: checked }));
            notify.success(
              checked
                ? t("citizenSettingsPreferences_smsUpdatesOn")
                : t("citizenSettingsPreferences_smsUpdatesOff"),
            );
          }}
        />
      </SettingsControlRow>
      <SettingsControlRow
        title={t("citizenSettingsPreferences_emailUpdates")}
        description={profile.email || t("citizenSettingsPreferences_noEmailAdded")}
      >
        <Switch
          checked={emailOn}
          disabled={!profile.email}
          aria-label={t("citizenSettingsPreferences_emailUpdates")}
          onCheckedChange={(checked) => {
            update((current) => ({ ...current, emailUpdates: checked }));
            notify.success(
              checked
                ? t("citizenSettingsPreferences_emailUpdatesOn")
                : t("citizenSettingsPreferences_emailUpdatesOff"),
            );
          }}
        />
      </SettingsControlRow>
    </SettingsCard>
  );
}
