import { LockIcon } from "lucide-react";
import { useTranslations } from "next-intl";

/**
 * Beside the Advocate credentials heading: who holds these details. Each detail's own
 * row sends its change, so there is no section-wide button.
 */
export function AdvocateSettingsCredentialsAction() {
  const t = useTranslations();
  return (
    <span className="flex items-center gap-1.5 text-body-compact text-muted-foreground">
      <LockIcon aria-hidden className="size-3.5" />
      {t("advocateSettingsCredentialsAction_managedByTheCourt")}
    </span>
  );
}
