"use client";

import * as React from "react";
import { Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";

import { ConfirmMark, notify } from "@/components/feedback";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

import { CitizenSettingsDscDialog } from "./citizen-settings-dsc-dialog";
import { focusCitizenSettingsHeading } from "./citizen-settings-heading";
import { useCitizenAccountSettings } from "./use-citizen-account-settings";

/**
 * In its card's header (Digital signature). With no DSC, setting one up is the section's one
 * action; with one, it is replaced or removed. One DSC per account.
 */
export function CitizenSettingsSignatureAction() {
  const t = useTranslations();
  const [settings, update] = useCitizenAccountSettings();
  const [settingUp, setSettingUp] = React.useState(false);
  const [removing, setRemoving] = React.useState(false);
  /* A removed DSC takes the Remove button with it. */
  const removed = React.useRef(false);
  const hasDsc = Boolean(settings.dsc);
  return (
    <div className="flex items-center gap-2">
      {hasDsc ? (
        <>
          {/* Remove on the left, the main action last at the right edge (owner, 2026-12-01). */}
          <Button
            type="button"
            variant="destructive-ghost"
            size="icon"
            aria-label={t("citizenSettingsSignatureAction_removeDsc")}
            onClick={() => {
              removed.current = false;
              setRemoving(true);
            }}
          >
            <Trash2Icon aria-hidden />
          </Button>
          <Button type="button" onClick={() => setSettingUp(true)}>
            {t("citizenSettingsSignatureAction_replace")}
          </Button>
        </>
      ) : (
        <Button type="button" onClick={() => setSettingUp(true)}>
          {t("citizenSettingsSignatureAction_setUpDsc")}
        </Button>
      )}

      <CitizenSettingsDscDialog open={settingUp} onOpenChange={setSettingUp} />

      <AlertDialog open={removing} onOpenChange={setRemoving}>
        <AlertDialogContent
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            if (!removed.current) return;
            event.preventDefault();
            focusCitizenSettingsHeading();
          }}
        >
          <AlertDialogHeader>
            <ConfirmMark danger icon={Trash2Icon} />
            <AlertDialogTitle>
              {t("citizenSettingsSignatureAction_removeThisDscQuestion")}
            </AlertDialogTitle>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common_cancel")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                removed.current = true;
                update((current) => {
                  const next = { ...current };
                  delete next.dsc;
                  return next;
                });
                notify.success(t("citizenSettingsSignatureAction_dscRemoved"));
              }}
            >
              {t("citizenSettingsSignatureAction_remove")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
