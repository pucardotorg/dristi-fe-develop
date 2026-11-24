"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import { useProfile } from "@/components/shell/profile";
import { Button } from "@/components/ui/button";
import { advocateProfileState } from "@/lib/citizen-settings/account";

import { CitizenSettingsAdvocateRequestDialog } from "./citizen-settings-advocate-request-dialog";
import { useCitizenAccountSettings } from "./use-citizen-account-settings";

/**
 * In its card's header (Account type): ask for an advocate profile, or, once it is approved,
 * switch to it. Nothing while a request waits: its Withdraw sits under it.
 */
export function CitizenSettingsAccountTypeAction() {
  const t = useTranslations();
  const router = useRouter();
  const { advocateProfileAvailable, setProfileRole } = useProfile();
  const [settings] = useCitizenAccountSettings();
  const [requesting, setRequesting] = React.useState(false);
  const advocate = advocateProfileState(settings, advocateProfileAvailable);

  if (advocate.state === "approved") {
    return (
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          // As the rail's switch does: the advocate profile opens on its own home.
          setProfileRole("advocate");
          router.push("/advocate");
        }}
      >
        {t("citizenSettingsAccountTypeAction_switchToAdvocate")}
      </Button>
    );
  }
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
