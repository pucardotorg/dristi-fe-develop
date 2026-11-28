"use client";

import { useTranslations } from "next-intl";

import { notify } from "@/components/feedback";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsControlRow } from "@/components/settings/settings-control-row";
import { SettingsLanguageControl } from "@/components/settings/settings-language-control";
import { Switch } from "@/components/ui/switch";
import { mobileDisplayValue } from "@/lib/cases/witnesses";

import { useCitizenAccountSettings, useCitizenProfile } from "./use-citizen-account-settings";

/**
 * This account's own choices:
 * - Language: every language at once, the one in use highlighted.
 * - Updates by SMS and by email. No PRD sets them per trigger yet, so one switch each,
 *   at the number and address in Profile. Email has nothing to send to until one is added.
 */
export function CitizenSettingsPreferences() {
  const t = useTranslations();
  const profile = useCitizenProfile();
  const [settings, update] = useCitizenAccountSettings();
  const emailOn = settings.emailUpdates && Boolean(profile.email);
  return (
    <SettingsCard sectionTitle>
      <SettingsControlRow title={t("citizenSettingsPreferences_language")}>
        <SettingsLanguageControl label={t("citizenSettingsPreferences_language")} />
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
