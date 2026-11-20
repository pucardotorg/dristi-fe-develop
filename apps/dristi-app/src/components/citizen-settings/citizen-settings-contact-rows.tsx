"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { notify } from "@/components/feedback";
import { SettingsRow } from "@/components/settings/settings-row";
import { Button } from "@/components/ui/button";
import { mobileDisplayValue } from "@/lib/cases/witnesses";
import { emailProblem } from "@/lib/citizen-settings/account";

import { CitizenSettingsFieldDialog } from "./citizen-settings-field-dialog";
import { CitizenSettingsMobileDialog } from "./citizen-settings-mobile-dialog";
import { CitizenSettingsNotAdded } from "./citizen-settings-not-added";
import { useCitizenAccountSettings, useCitizenProfile } from "./use-citizen-account-settings";

/**
 * The mobile number and email, rows of a Profile card. Both profiles of an account share
 * them, and both change in place: the mobile number through an OTP, since it is the
 * sign-in.
 */
export function CitizenSettingsContactRows() {
  const t = useTranslations();
  const profile = useCitizenProfile();
  const [, update] = useCitizenAccountSettings();
  const [editing, setEditing] = React.useState<"mobile" | "email" | null>(null);
  const close = (open: boolean) => {
    if (!open) setEditing(null);
  };
  return (
    <>
      <SettingsRow
        label={t("citizenSettingsContactRows_mobileNumber")}
        description={t("citizenSettingsContactRows_usedToSignIn")}
        action={
          <Button type="button" variant="outline" onClick={() => setEditing("mobile")}>
            {profile.mobile
              ? t("citizenSettingsContactRows_edit")
              : t("citizenSettingsContactRows_add")}
          </Button>
        }
      >
        {profile.mobile ? (
          <span className="tabular-nums">{mobileDisplayValue(profile.mobile)}</span>
        ) : (
          <CitizenSettingsNotAdded />
        )}
      </SettingsRow>
      <SettingsRow
        label={t("citizenSettingsContactRows_email")}
        action={
          <Button type="button" variant="outline" onClick={() => setEditing("email")}>
            {profile.email
              ? t("citizenSettingsContactRows_edit")
              : t("citizenSettingsContactRows_add")}
          </Button>
        }
      >
        {profile.email || <CitizenSettingsNotAdded />}
      </SettingsRow>

      <CitizenSettingsMobileDialog
        open={editing === "mobile"}
        onOpenChange={close}
        current={profile.mobile}
      />
      <CitizenSettingsFieldDialog
        open={editing === "email"}
        onOpenChange={close}
        title={
          profile.email
            ? t("citizenSettingsContactRows_editEmail")
            : t("citizenSettingsContactRows_addEmail")
        }
        label={t("citizenSettingsContactRows_email")}
        initial={profile.email}
        type="email"
        autoComplete="email"
        problem={(value) =>
          emailProblem(value) ? t("citizenSettingsContactRows_enterAnEmailLikeNameExample") : null
        }
        onSave={(value) => {
          update((current) => ({ ...current, email: value }));
          notify.success(t("citizenSettingsContactRows_emailSaved"));
        }}
      />
    </>
  );
}
