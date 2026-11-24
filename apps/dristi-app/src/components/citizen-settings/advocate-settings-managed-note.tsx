import { LockIcon } from "lucide-react";
import { useTranslations } from "next-intl";

/** At the foot of the Bar details card: the court holds them (REG-13, REG-21–23). */
export function AdvocateSettingsManagedNote() {
  const t = useTranslations();
  return (
    <>
      <LockIcon aria-hidden className="size-3.5 shrink-0" />
      {t("advocateSettingsManagedNote_managedByTheCourt")}
    </>
  );
}
