"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";

import { CitizenSettingsPasswordDialog } from "./citizen-settings-password-dialog";
import { useCitizenAccountSettings } from "./use-citizen-account-settings";

/** Beside the Sign-in & security heading: the section's one action. */
export function CitizenSettingsSecurityAction() {
  const t = useTranslations();
  const [settings] = useCitizenAccountSettings();
  const [open, setOpen] = React.useState(false);
  const hasPassword = Boolean(settings.passwordSetOn);
  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        {hasPassword
          ? t("citizenSettingsSecurityAction_changePassword")
          : t("citizenSettingsSecurityAction_setPassword")}
      </Button>
      <CitizenSettingsPasswordDialog open={open} onOpenChange={setOpen} hasPassword={hasPassword} />
    </>
  );
}
