"use client";

import { LockIcon } from "lucide-react";
import { useTranslations } from "next-intl";

/** At the foot of a card the court's staff records hold (REG-30, RLE-03): who keeps it. */
export function CourtSettingsManagedNote() {
  const t = useTranslations();
  return (
    <>
      <LockIcon aria-hidden className="size-3.5 shrink-0" />
      {t("courtSettingsManagedNote_managedByTheCourt")}
    </>
  );
}
