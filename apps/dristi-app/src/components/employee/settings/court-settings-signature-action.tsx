"use client";

import * as React from "react";
import { Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";

import { useCourtAccountSettings } from "@/components/employee/use-court-account-settings";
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

import { CourtSettingsDscDialog } from "./court-settings-dsc-dialog";
import { focusCourtSettingsHeading } from "./court-settings-heading";

/**
 * In the DSC card's header. With no DSC, setting one up is the card's one action; with
 * one, it is replaced or removed. One DSC per login.
 */
export function CourtSettingsSignatureAction() {
  const t = useTranslations();
  const [settings, update] = useCourtAccountSettings();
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
            aria-label={t("courtSettingsSignatureAction_removeDsc")}
            onClick={() => {
              removed.current = false;
              setRemoving(true);
            }}
          >
            <Trash2Icon aria-hidden />
          </Button>
          <Button type="button" onClick={() => setSettingUp(true)}>
            {t("courtSettingsSignatureAction_replace")}
          </Button>
        </>
      ) : (
        <Button type="button" onClick={() => setSettingUp(true)}>
          {t("courtSettingsSignatureAction_setUpDsc")}
        </Button>
      )}

      <CourtSettingsDscDialog open={settingUp} onOpenChange={setSettingUp} />

      <AlertDialog open={removing} onOpenChange={setRemoving}>
        <AlertDialogContent
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            if (!removed.current) return;
            event.preventDefault();
            focusCourtSettingsHeading();
          }}
        >
          <AlertDialogHeader>
            <ConfirmMark danger icon={Trash2Icon} />
            <AlertDialogTitle>
              {t("courtSettingsSignatureAction_removeThisDscQuestion")}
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
                notify.success(t("courtSettingsSignatureAction_dscRemoved"));
              }}
            >
              {t("courtSettingsSignatureAction_remove")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
