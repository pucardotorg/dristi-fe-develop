"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";

import { useAccess } from "@/components/access/access-state";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsRow } from "@/components/settings/settings-row";
import { Button } from "@/components/ui/button";

/**
 * Who works in this advocate's office (OFC-11). People is a top-level page (OFC-10), so
 * Settings counts them and links there rather than managing them twice.
 */
export function AdvocateSettingsOffice() {
  const t = useTranslations();
  const { office } = useAccess();
  return (
    <SettingsCard>
      <SettingsRow
        label={t("advocateSettingsOffice_peopleInYourOffice")}
        action={
          <Button asChild variant="outline">
            <Link href="/people">{t("advocateSettingsOffice_manage")}</Link>
          </Button>
        }
      >
        {t("advocateSettingsOffice_countPeople", { count: office.length })}
      </SettingsRow>
    </SettingsCard>
  );
}
