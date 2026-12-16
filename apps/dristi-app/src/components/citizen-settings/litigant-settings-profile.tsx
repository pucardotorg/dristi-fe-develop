"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { useLocale } from "@/components/shell/locale";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsRow } from "@/components/settings/settings-row";
import { Button } from "@/components/ui/button";
import { formatCaseDate } from "@/lib/cases/types";
import { idUpload } from "@/lib/join/content";
import { pick } from "@/lib/onboarding/content";
import { addressLine } from "@/lib/vakalatnama/format";

import { CitizenSettingsContactRows } from "./citizen-settings-contact-rows";
import { CitizenSettingsDetailsDialog } from "./citizen-settings-details-dialog";
import { CitizenSettingsNotAdded } from "./citizen-settings-not-added";
import { useCitizenAccountSettings, useCitizenProfile } from "./use-citizen-account-settings";

/**
 * Who the litigant is. No one approves a litigant's own details, so they change at once,
 * with one Edit account details at the card's foot, as on every Profile.
 */
export function LitigantSettingsProfile() {
  const t = useTranslations();
  const { locale } = useLocale();
  const profile = useCitizenProfile();
  const [settings] = useCitizenAccountSettings();
  const [editing, setEditing] = React.useState(false);

  const id = settings.officialId;
  return (
    <>
      <SettingsCard
        sectionTitle
        action={
          <Button type="button" onClick={() => setEditing(true)}>
            {t("litigantSettingsProfile_editAccountDetails")}
          </Button>
        }
      >
        <SettingsRow label={t("litigantSettingsProfile_fullName")}>{profile.name}</SettingsRow>
        <CitizenSettingsContactRows />
        <SettingsRow label={t("litigantSettingsProfile_address")}>
          {settings.address ? addressLine(settings.address) : <CitizenSettingsNotAdded />}
        </SettingsRow>
        <SettingsRow
          label={t("litigantSettingsProfile_officialId")}
          description={
            id
              ? t("litigantSettingsProfile_fileNameAddedOnDate", {
                  fileName: id.fileName,
                  date: formatCaseDate(id.addedOn),
                })
              : undefined
          }
        >
          {id ? pick(idUpload.idTypes[id.type], locale) : <CitizenSettingsNotAdded />}
        </SettingsRow>
      </SettingsCard>
      <CitizenSettingsDetailsDialog profile="litigant" open={editing} onOpenChange={setEditing} />
    </>
  );
}
