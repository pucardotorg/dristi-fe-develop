"use client";

import * as React from "react";
import { BellOffIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { ConfirmMark, notify } from "@/components/feedback";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsControlRow } from "@/components/settings/settings-control-row";
import { SettingsLanguageControl } from "@/components/settings/settings-language-control";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Switch } from "@/components/ui/switch";
import { mobileDisplayValue } from "@/lib/cases/witnesses";

import { useCitizenAccountSettings, useCitizenProfile } from "./use-citizen-account-settings";

/**
 * This account's own choices:
 * - Language: every language at once, the one in use highlighted.
 * - Updates by SMS and by email. No PRD sets them per trigger yet, so one switch each,
 *   at the number and address in Profile. Email has nothing to send to until one is added.
 *   Turning one off asks first and says what stops coming that way (stakeholder review A9,
 *   9 Dec 2026; what exactly stops is in docs/product/open-questions.md).
 */
type Channel = "sms" | "email";

const OFF_COPY = {
  sms: {
    title: "citizenSettingsPreferences_turnOffSmsUpdatesQuestion",
    description: "citizenSettingsPreferences_smsUpdatesOffWhatStops",
    done: "citizenSettingsPreferences_smsUpdatesOff",
  },
  email: {
    title: "citizenSettingsPreferences_turnOffEmailUpdatesQuestion",
    description: "citizenSettingsPreferences_emailUpdatesOffWhatStops",
    done: "citizenSettingsPreferences_emailUpdatesOff",
  },
} as const;

export function CitizenSettingsPreferences() {
  const t = useTranslations();
  const profile = useCitizenProfile();
  const [settings, update] = useCitizenAccountSettings();
  const emailOn = settings.emailUpdates && Boolean(profile.email);
  const [turningOff, setTurningOff] = React.useState<Channel | null>(null);
  const asking = turningOff ? OFF_COPY[turningOff] : null;

  function turnOff(channel: Channel) {
    update((current) =>
      channel === "sms" ? { ...current, smsUpdates: false } : { ...current, emailUpdates: false },
    );
    notify.success(t(OFF_COPY[channel].done));
  }

  return (
    <>
      <SettingsCard sectionTitle>
        <SettingsControlRow title={t("citizenSettingsPreferences_language")}>
          <SettingsLanguageControl label={t("citizenSettingsPreferences_language")} />
        </SettingsControlRow>
        <SettingsControlRow
          title={t("citizenSettingsPreferences_smsUpdates")}
          description={profile.mobile ? mobileDisplayValue(profile.mobile) : undefined}
        >
          <Switch
            checked={settings.smsUpdates}
            aria-label={t("citizenSettingsPreferences_smsUpdates")}
            onCheckedChange={(checked) => {
              if (!checked) {
                setTurningOff("sms");
                return;
              }
              update((current) => ({ ...current, smsUpdates: true }));
              notify.success(t("citizenSettingsPreferences_smsUpdatesOn"));
            }}
          />
        </SettingsControlRow>
        <SettingsControlRow
          title={t("citizenSettingsPreferences_emailUpdates")}
          description={profile.email || t("citizenSettingsPreferences_noEmailAdded")}
        >
          <Switch
            checked={emailOn}
            disabled={!profile.email}
            aria-label={t("citizenSettingsPreferences_emailUpdates")}
            onCheckedChange={(checked) => {
              if (!checked) {
                setTurningOff("email");
                return;
              }
              update((current) => ({ ...current, emailUpdates: true }));
              notify.success(t("citizenSettingsPreferences_emailUpdatesOn"));
            }}
          />
        </SettingsControlRow>
      </SettingsCard>

      <AlertDialog
        open={turningOff !== null}
        onOpenChange={(open) => (open ? null : setTurningOff(null))}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <ConfirmMark icon={BellOffIcon} />
            <AlertDialogTitle>{asking ? t(asking.title) : null}</AlertDialogTitle>
            <AlertDialogDescription>{asking ? t(asking.description) : null}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common_cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (turningOff) turnOff(turningOff);
              }}
            >
              {t("citizenSettingsPreferences_turnOff")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
