"use client";

import { useTranslations } from "next-intl";

import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsRow } from "@/components/settings/settings-row";
import { SELF } from "@/lib/access/content";

/**
 * Whose office the clerk works in. In this build the demo clerk is clerk to the signed-in
 * advocate and has a seat on every case the advocate holds a vakalatnama in
 * (`lib/cases/applications.ts`). Only the advocate adds or removes people, on their People
 * page (OFC-10), so this is shown, not changed.
 */
export function ClerkSettingsOffice() {
  const t = useTranslations();
  return (
    <SettingsCard sectionTitle>
      <SettingsRow label={t("clerkSettingsOffice_clerkTo")}>{SELF.name}</SettingsRow>
      <SettingsRow label={t("clerkSettingsOffice_cases")}>
        {t("clerkSettingsOffice_everyCaseTheyHoldAVakalatnamaIn")}
      </SettingsRow>
    </SettingsCard>
  );
}
