import { useTranslations } from "next-intl";

import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsLinkRow } from "@/components/settings/settings-link-row";

/** The platform's terms and privacy pages, the ones the court sign-in links to. */
export function CourtSettingsLegal() {
  const t = useTranslations();
  return (
    <SettingsCard>
      <SettingsLinkRow href="/terms" title={t("courtSettingsLegal_termsOfUse")} />
      <SettingsLinkRow href="/privacy" title={t("courtSettingsLegal_privacyPolicy")} />
    </SettingsCard>
  );
}
