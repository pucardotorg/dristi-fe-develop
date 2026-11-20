"use client";

import { useTranslations } from "next-intl";

import { useCourtAccountSettings } from "@/components/employee/use-court-account-settings";
import { notify } from "@/components/feedback";
import { useLocale } from "@/components/shell/locale";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsControlRow } from "@/components/settings/settings-control-row";
import { SegmentedControl, SegmentedControlItem } from "@/components/ui/segmented-control";
import { Switch } from "@/components/ui/switch";
import { LANGUAGE_NAME } from "@/lib/locale-config";
import type { Locale } from "@/lib/onboarding/content";

/**
 * This login's own choices:
 * - Language: English and the deployment's second language — the citizen top bar's
 *   switch. The court top bar has none, so this is where a court login changes it.
 * - Email updates, at the address the court created the account with (REG-33). No PRD
 *   sets this per trigger yet, so it is one switch.
 */
export function CourtSettingsPreferences() {
  const t = useTranslations();
  const { locale, setLocale, secondLanguage } = useLocale();
  const [settings, update] = useCourtAccountSettings();
  const languages: readonly Locale[] = ["en", secondLanguage];
  return (
    <SettingsCard>
      <SettingsControlRow title={t("courtSettingsPreferences_language")}>
        <SegmentedControl
          type="single"
          className="w-fit"
          value={locale}
          onValueChange={(value) => {
            const chosen = languages.find((language) => language === value);
            if (chosen) setLocale(chosen);
          }}
          aria-label={t("courtSettingsPreferences_language")}
        >
          {languages.map((language) => (
            <SegmentedControlItem key={language} value={language} lang={language}>
              {LANGUAGE_NAME[language]}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
      </SettingsControlRow>
      <SettingsControlRow title={t("courtSettingsPreferences_emailUpdates")}>
        <Switch
          checked={settings.emailUpdates}
          aria-label={t("courtSettingsPreferences_emailUpdates")}
          onCheckedChange={(checked) => {
            update((current) => ({ ...current, emailUpdates: checked }));
            notify.success(
              checked
                ? t("courtSettingsPreferences_emailUpdatesOn")
                : t("courtSettingsPreferences_emailUpdatesOff"),
            );
          }}
        />
      </SettingsControlRow>
    </SettingsCard>
  );
}
