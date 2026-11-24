"use client";

import { useLocale } from "@/components/shell/locale";
import { SegmentedControl, SegmentedControlItem } from "@/components/ui/segmented-control";
import { LANGUAGE_CHOICES, LANGUAGE_NAME, SECOND_LANGUAGES } from "@/lib/locale-config";

type SettingsLanguageControlProps = {
  /** The control's accessible name: the row's own title. */
  label: string;
};

/**
 * Every language at once, the one in use highlighted: one tap, nothing behind a menu
 * (owner, 2026-11-25). Picking a language other than English also makes it the top
 * bar's second language, as the top bar's own menu does.
 */
export function SettingsLanguageControl({ label }: SettingsLanguageControlProps) {
  const { locale, setLocale, setSecondLanguage } = useLocale();
  return (
    <SegmentedControl
      type="single"
      className="w-fit max-w-full"
      value={locale}
      onValueChange={(value) => {
        if (value === "en") {
          setLocale("en");
          return;
        }
        const second = SECOND_LANGUAGES.find((language) => language === value);
        if (second) setSecondLanguage(second);
      }}
      aria-label={label}
    >
      {LANGUAGE_CHOICES.map((language) => (
        <SegmentedControlItem key={language} value={language} lang={language}>
          {LANGUAGE_NAME[language]}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}
