"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsRow } from "@/components/settings/settings-row";
import { Button } from "@/components/ui/button";
import {
  defaultFormat,
  readDetailsFormats,
  serverDetailsFormats,
  subscribeToDetailsFormats,
} from "@/lib/filing/details-formats";

/**
 * The advocate's own defaults for filing: the additional details formats a filing and a
 * bulk upload start from (BLK-10a, BLK-10d). They are edited on their own page, reached
 * until now only from inside a filing; Settings shows how many and which is the default.
 */
export function AdvocateSettingsFiling() {
  const t = useTranslations();
  const formats = React.useSyncExternalStore(
    subscribeToDetailsFormats,
    readDetailsFormats,
    serverDetailsFormats,
  );
  const chosen = defaultFormat(formats);
  return (
    <SettingsCard>
      <SettingsRow
        label={t("advocateSettingsFiling_additionalDetailsFormats")}
        description={
          chosen ? t("advocateSettingsFiling_defaultName", { name: chosen.name }) : undefined
        }
        action={
          <Button asChild variant="outline">
            <Link href="/filings/formats">{t("advocateSettingsFiling_manage")}</Link>
          </Button>
        }
      >
        {t("advocateSettingsFiling_countFormats", { count: formats.length })}
      </SettingsRow>
    </SettingsCard>
  );
}
