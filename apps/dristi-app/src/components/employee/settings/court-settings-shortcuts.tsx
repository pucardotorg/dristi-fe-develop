"use client";

import { useTranslations } from "next-intl";

import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsControlRow } from "@/components/settings/settings-control-row";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { useModifierKey } from "@/hooks/use-modifier-key";

/**
 * The keys the court screens answer to, listed to read. Only keys that are built are
 * named. Templates, the text a person saves and types with `/`, are their own section.
 */
export function CourtSettingsShortcuts() {
  const t = useTranslations();
  const modifier = useModifierKey();
  const alt = modifier === "⌘" ? "⌥" : "Alt";

  return (
    <SettingsCard sectionTitle>
      <SettingsControlRow title={t("courtSettingsShortcuts_search")}>
        <KbdGroup>
          <Kbd>{modifier}</Kbd>
          <Kbd>K</Kbd>
        </KbdGroup>
      </SettingsControlRow>
      <SettingsControlRow title={t("courtSettingsShortcuts_foldTheRail")}>
        <KbdGroup>
          <Kbd>{modifier}</Kbd>
          <Kbd>B</Kbd>
        </KbdGroup>
      </SettingsControlRow>
      <SettingsControlRow
        title={t("courtSettingsShortcuts_backToToday")}
        description={t("courtSettingsShortcuts_onTheCauseList")}
      >
        <Kbd>T</Kbd>
      </SettingsControlRow>
      <SettingsControlRow
        title={t("courtSettingsShortcuts_listTextShortcuts")}
        description={t("courtSettingsShortcuts_inAnOrder")}
      >
        <Kbd>/</Kbd>
      </SettingsControlRow>
      <SettingsControlRow
        title={t("courtSettingsShortcuts_moveAColumn")}
        description={t("courtSettingsShortcuts_fromACauseListColumnHeading")}
      >
        <KbdGroup>
          <Kbd>{alt}</Kbd>
          <Kbd>←</Kbd>
          <Kbd>→</Kbd>
        </KbdGroup>
      </SettingsControlRow>
    </SettingsCard>
  );
}
