"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { useCourtProfile } from "@/components/employee/use-court-account-settings";
import { Button } from "@/components/ui/button";

import { CourtSettingsPasswordDialog } from "./court-settings-password-dialog";

/** Beside the Sign-in & security heading: the section's one action. */
export function CourtSettingsSecurityAction() {
  const t = useTranslations();
  const profile = useCourtProfile();
  const [changing, setChanging] = React.useState(false);
  return (
    <>
      <Button type="button" onClick={() => setChanging(true)}>
        {t("courtSettingsSecurityAction_changePassword")}
      </Button>
      <CourtSettingsPasswordDialog
        open={changing}
        onOpenChange={setChanging}
        account={{ username: profile.username, name: profile.name }}
      />
    </>
  );
}
