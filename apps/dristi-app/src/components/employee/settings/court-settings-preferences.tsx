"use client";

import { useTranslations } from "next-intl";

import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsControlRow } from "@/components/settings/settings-control-row";
import { SettingsLanguageControl } from "@/components/settings/settings-language-control";

/**
 * This login's own choices: the language, every one shown at once. The court top bar
 * has no language switch, so this is where a court login changes it. No email updates:
 * court staff do not get them (design review, 2026-11-20).
 */
export function CourtSettingsPreferences() {
  const t = useTranslations();
  return (
    <SettingsCard sectionTitle>
      <SettingsControlRow title={t("courtSettingsPreferences_language")}>
        <SettingsLanguageControl label={t("courtSettingsPreferences_language")} />
      </SettingsControlRow>
    </SettingsCard>
  );
}
