import { useTranslations } from "next-intl";

/** A detail the account has not given yet, in the value's place. */
export function CitizenSettingsNotAdded() {
  const t = useTranslations();
  return <span className="text-muted-foreground">{t("citizenSettingsNotAdded_notAdded")}</span>;
}
