"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsRow } from "@/components/settings/settings-row";
import { Button } from "@/components/ui/button";

import { CitizenSettingsContactRows } from "./citizen-settings-contact-rows";
import { CitizenSettingsDetailsDialog } from "./citizen-settings-details-dialog";
import { useCitizenProfile } from "./use-citizen-account-settings";

/**
 * Who the clerk is. A clerk registers like a litigant where the state does not ask for
 * clerk approval (REG-25), so the details change at once, with one Edit account details
 * at the card's foot, as on every Profile.
 */
export function ClerkSettingsProfile() {
  const t = useTranslations();
  const profile = useCitizenProfile();
  const [editing, setEditing] = React.useState(false);
  return (
    <>
      <SettingsCard
        sectionTitle
        action={
          <Button type="button" onClick={() => setEditing(true)}>
            {t("clerkSettingsProfile_editAccountDetails")}
          </Button>
        }
      >
        <SettingsRow label={t("clerkSettingsProfile_fullName")}>{profile.name}</SettingsRow>
        <CitizenSettingsContactRows />
      </SettingsCard>
      <CitizenSettingsDetailsDialog profile="clerk" open={editing} onOpenChange={setEditing} />
    </>
  );
}
