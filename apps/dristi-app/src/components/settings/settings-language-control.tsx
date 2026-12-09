"use client";

import { useLocale } from "@/components/shell/locale";
import { SegmentedControl, SegmentedControlItem } from "@/components/ui/segmented-control";
import { fallbackLanguages } from "@/lib/languages/languages";

type SettingsLanguageControlProps = {
  /** The control's accessible name: the row's own title. */
  label: string;
};

/**
 * Every language at once, the one in use highlighted: one tap, nothing behind a menu
 * (owner, 2026-11-25). The languages are the backend's, the same list the top bar's
 * switch reads (`useLocale().uiLanguages`); until it arrives, or if it can't be had,
 * English and the language in use. Picking one other than the default also makes it the
 * top bar's second language, as the top bar's own menu does.
 */
export function SettingsLanguageControl({ label }: SettingsLanguageControlProps) {
  const { language, setLanguage, setSecondLanguage, uiLanguages } = useLocale();
  const ready = uiLanguages.status === "ready" && uiLanguages.languages.length > 0;
  const listed = ready ? uiLanguages.languages : fallbackLanguages(language);
  /* The default (English) first, then the rest in the backend's order. */
  const languages = [
    ...listed.filter((choice) => choice.isDefault),
    ...listed.filter((choice) => !choice.isDefault),
  ];
  return (
    <SegmentedControl
      type="single"
      className="w-fit max-w-full"
      value={language}
      onValueChange={(code) => {
        const chosen = languages.find((choice) => choice.code === code);
        if (!chosen) return;
        if (chosen.isDefault) setLanguage(chosen.code);
        else setSecondLanguage(chosen.code);
      }}
      aria-label={label}
    >
      {languages.map((choice) => (
        <SegmentedControlItem key={choice.code} value={choice.code} lang={choice.code}>
          {choice.nativeName}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}
