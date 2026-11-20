"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { notify } from "@/components/feedback";
import { useLocale } from "@/components/shell/locale";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsRow } from "@/components/settings/settings-row";
import { Button } from "@/components/ui/button";
import { formatCaseDate } from "@/lib/cases/types";
import { idUpload } from "@/lib/join/content";
import { pick } from "@/lib/onboarding/content";
import { addressLine } from "@/lib/vakalatnama/format";

import { CitizenSettingsAddressDialog } from "./citizen-settings-address-dialog";
import { CitizenSettingsContactRows } from "./citizen-settings-contact-rows";
import { CitizenSettingsFieldDialog } from "./citizen-settings-field-dialog";
import { CitizenSettingsIdDialog } from "./citizen-settings-id-dialog";
import { CitizenSettingsNotAdded } from "./citizen-settings-not-added";
import {
  saveAccountName,
  useCitizenAccountSettings,
  useCitizenProfile,
} from "./use-citizen-account-settings";

type Editing = "name" | "address" | "id" | null;

/**
 * Who the litigant is. Each detail changes on its own row, in place: no one approves a
 * litigant's own details.
 */
export function LitigantSettingsProfile() {
  const t = useTranslations();
  const { locale } = useLocale();
  const profile = useCitizenProfile();
  const [settings] = useCitizenAccountSettings();
  const [editing, setEditing] = React.useState<Editing>(null);
  const close = (open: boolean) => {
    if (!open) setEditing(null);
  };

  function action(target: Exclude<Editing, null>, filled: boolean) {
    return (
      <Button type="button" variant="outline" onClick={() => setEditing(target)}>
        {filled ? t("litigantSettingsProfile_edit") : t("litigantSettingsProfile_add")}
      </Button>
    );
  }

  const id = settings.officialId;
  return (
    <>
      <SettingsCard>
        <SettingsRow label={t("litigantSettingsProfile_fullName")} action={action("name", true)}>
          {profile.name}
        </SettingsRow>
        <CitizenSettingsContactRows />
        <SettingsRow
          label={t("litigantSettingsProfile_address")}
          action={action("address", Boolean(settings.address))}
        >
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
          action={
            <Button type="button" variant="outline" onClick={() => setEditing("id")}>
              {id ? t("litigantSettingsProfile_replace") : t("litigantSettingsProfile_add")}
            </Button>
          }
        >
          {id ? pick(idUpload.idTypes[id.type], locale) : <CitizenSettingsNotAdded />}
        </SettingsRow>
      </SettingsCard>

      <CitizenSettingsFieldDialog
        open={editing === "name"}
        onOpenChange={close}
        title={t("litigantSettingsProfile_editFullName")}
        label={t("litigantSettingsProfile_fullName")}
        initial={profile.name}
        autoComplete="name"
        problem={(value) => (value.trim() ? null : t("litigantSettingsProfile_enterYourFullName"))}
        onSave={(value) => {
          saveAccountName(value);
          notify.success(t("litigantSettingsProfile_nameSaved"));
        }}
      />
      <CitizenSettingsAddressDialog
        field="address"
        open={editing === "address"}
        onOpenChange={close}
      />
      <CitizenSettingsIdDialog open={editing === "id"} onOpenChange={close} />
    </>
  );
}
