import { useTranslations } from "next-intl";

import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsLinkRow } from "@/components/settings/settings-link-row";

/** The platform's terms and privacy pages, accepted at registration (REG-06, REG-16a). */
export function CitizenSettingsLegal() {
  const t = useTranslations();
  return (
    <SettingsCard>
      <SettingsLinkRow href="/terms" title={t("citizenSettingsLegal_termsOfUse")} />
      <SettingsLinkRow href="/privacy" title={t("citizenSettingsLegal_privacyPolicy")} />
    </SettingsCard>
  );
}
