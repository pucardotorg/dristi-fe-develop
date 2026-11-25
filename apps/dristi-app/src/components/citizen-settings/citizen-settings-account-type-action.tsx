"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { useProfile } from "@/components/shell/profile";
import { Button } from "@/components/ui/button";
import { advocateProfileState } from "@/lib/citizen-settings/account";

import { CitizenSettingsAdvocateRequestDialog } from "./citizen-settings-advocate-request-dialog";
import { useCitizenAccountSettings } from "./use-citizen-account-settings";

/**
 * At its card's foot (Account type): ask for an advocate profile. Nothing while a request
 * waits (its Withdraw sits under it), and nothing once approved.
 */
export function CitizenSettingsAccountTypeAction() {
  const t = useTranslations();
  const { advocateProfileAvailable } = useProfile();
  const [settings] = useCitizenAccountSettings();
  const [requesting, setRequesting] = React.useState(false);
  const advocate = advocateProfileState(settings, advocateProfileAvailable);

  /* Approved: the account holds both profiles, and the picker at the top of the menu
     switches between them. */
  if (advocate.state === "approved") return null;
  return (
    <>
      {advocate.state === "none" ? (
        <Button type="button" variant="outline" onClick={() => setRequesting(true)}>
          {t("citizenSettingsAccountTypeAction_requestAdvocateProfile")}
        </Button>
      ) : null}
      <CitizenSettingsAdvocateRequestDialog open={requesting} onOpenChange={setRequesting} />
    </>
  );
}
