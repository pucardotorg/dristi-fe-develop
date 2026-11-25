"use client";

import { useTranslations } from "next-intl";

import { SettingsRow } from "@/components/settings/settings-row";
import { mobileDisplayValue } from "@/lib/cases/witnesses";

import { CitizenSettingsNotAdded } from "./citizen-settings-not-added";
import { useCitizenProfile } from "./use-citizen-account-settings";

/**
 * The mobile number and email, rows of a Profile card. Both profiles of an account share
 * them. The mobile number is the sign-in and does not change here, for now (design
 * review, 2026-11-20), the same on every profile, so switching profile is no way around
 * it; email changes with the card's Edit account details.
 */
export function CitizenSettingsContactRows() {
  const t = useTranslations();
  const profile = useCitizenProfile();
  return (
    <>
      <SettingsRow
        label={t("citizenSettingsContactRows_mobileNumber")}
        description={t("citizenSettingsContactRows_usedToSignIn")}
      >
        {profile.mobile ? (
          <span className="tabular-nums">{mobileDisplayValue(profile.mobile)}</span>
        ) : (
          <CitizenSettingsNotAdded />
        )}
      </SettingsRow>
      <SettingsRow label={t("citizenSettingsContactRows_email")}>
        {profile.email || <CitizenSettingsNotAdded />}
      </SettingsRow>
    </>
  );
}
