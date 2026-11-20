"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { notify } from "@/components/feedback";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsRow } from "@/components/settings/settings-row";
import { Button } from "@/components/ui/button";

import { CitizenSettingsContactRows } from "./citizen-settings-contact-rows";
import { CitizenSettingsFieldDialog } from "./citizen-settings-field-dialog";
import { saveClerkName, useCitizenProfile } from "./use-citizen-account-settings";

/**
 * Who the clerk is. A clerk registers like a litigant where the state does not ask for
 * clerk approval (REG-25), so each detail changes in place, as the litigant's do.
 */
export function ClerkSettingsProfile() {
  const t = useTranslations();
  const profile = useCitizenProfile();
  const [editingName, setEditingName] = React.useState(false);
  return (
    <>
      <SettingsCard>
        <SettingsRow
          label={t("clerkSettingsProfile_fullName")}
          action={
            <Button type="button" variant="outline" onClick={() => setEditingName(true)}>
              {t("clerkSettingsProfile_edit")}
            </Button>
          }
        >
          {profile.name}
        </SettingsRow>
        <CitizenSettingsContactRows />
      </SettingsCard>

      <CitizenSettingsFieldDialog
        open={editingName}
        onOpenChange={setEditingName}
        title={t("clerkSettingsProfile_editFullName")}
        label={t("clerkSettingsProfile_fullName")}
        initial={profile.name}
        autoComplete="name"
        problem={(value) => (value.trim() ? null : t("clerkSettingsProfile_enterYourFullName"))}
        onSave={(value) => {
          saveClerkName(value);
          notify.success(t("clerkSettingsProfile_nameSaved"));
        }}
      />
    </>
  );
}
