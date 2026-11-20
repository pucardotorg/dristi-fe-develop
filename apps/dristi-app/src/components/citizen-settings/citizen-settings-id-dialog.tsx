"use client";

import { useTranslations } from "next-intl";

import { AddIdForm } from "@/components/home/add-id-dialog";
import { notify } from "@/components/feedback";
import { useLocale } from "@/components/shell/locale";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { todayIso } from "@/lib/filing/format";

import { useCitizenAccountSettings } from "./use-citizen-account-settings";

type CitizenSettingsIdDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Add or replace the official ID, with the home's add-your-ID form (type, file, clarity
 * check). Only the type and the file's name are kept: this browser cannot hold the file.
 * An entry window: a click outside does not close it.
 */
export function CitizenSettingsIdDialog({ open, onOpenChange }: CitizenSettingsIdDialogProps) {
  const t = useTranslations();
  const { locale } = useLocale();
  const [settings, update] = useCitizenAccountSettings();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-lg"
        aria-describedby={undefined}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>
            {settings.officialId
              ? t("citizenSettingsIdDialog_replaceOfficialId")
              : t("citizenSettingsIdDialog_addOfficialId")}
          </DialogTitle>
        </DialogHeader>
        <AddIdForm
          locale={locale}
          onCancel={() => onOpenChange(false)}
          onSubmitted={({ idType, file }) => {
            update((current) => ({
              ...current,
              officialId: { type: idType, fileName: file.name, addedOn: todayIso() },
            }));
            notify.success(t("citizenSettingsIdDialog_idSaved"));
            onOpenChange(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
