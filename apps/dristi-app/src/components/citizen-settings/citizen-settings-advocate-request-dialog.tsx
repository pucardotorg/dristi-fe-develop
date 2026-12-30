"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { notify } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { sendAdvocateRequest } from "@/lib/citizen-settings/account";
import { todayIso } from "@/lib/filing/format";

import { DocumentFileField } from "./document-file-field";
import { focusCitizenSettingsHeading } from "./citizen-settings-heading";
import { useCitizenAccountSettings } from "./use-citizen-account-settings";

type CitizenSettingsAdvocateRequestDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Ask for an advocate profile: the Bar registration number and the Bar Council ID the
 * court checks it against (REG-13, REG-14). The request waits for the court; the
 * sandbox approves it from the account menu. An entry window: a click outside does not
 * close it.
 */
export function CitizenSettingsAdvocateRequestDialog({
  open,
  onOpenChange,
}: CitizenSettingsAdvocateRequestDialogProps) {
  const t = useTranslations();
  /* A sent request takes Request advocate profile, which opened this window, with it. */
  const sent = React.useRef(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) sent.current = false;
        onOpenChange(next);
      }}
    >
      <DialogContent
        className="sm:max-w-lg"
        onInteractOutside={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => {
          if (!sent.current) return;
          event.preventDefault();
          focusCitizenSettingsHeading();
        }}
      >
        <DialogHeader>
          <DialogTitle>
            {t("citizenSettingsAdvocateRequestDialog_requestAnAdvocateProfile")}
          </DialogTitle>
          <DialogDescription>
            {t("citizenSettingsAdvocateRequestDialog_theCourtApprovesItBeforeYou")}
          </DialogDescription>
        </DialogHeader>
        <RequestForm
          onSent={() => {
            sent.current = true;
          }}
          onDone={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function RequestForm({ onSent, onDone }: { onSent: () => void; onDone: () => void }) {
  const t = useTranslations();
  const [, update] = useCitizenAccountSettings();
  const [barNumber, setBarNumber] = React.useState("");
  const [barId, setBarId] = React.useState<File | null>(null);
  const [tried, setTried] = React.useState(false);
  const missingNumber = tried && !barNumber.trim();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTried(true);
    if (!barNumber.trim() || !barId) return;
    update((settings) =>
      sendAdvocateRequest(settings, { barNumber, barIdFileName: barId.name }, todayIso()),
    );
    notify.success(t("citizenSettingsAdvocateRequestDialog_requestSent"));
    onSent();
    onDone();
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <Field data-invalid={missingNumber}>
        <FieldLabel>{t("citizenSettingsAdvocateRequestDialog_barRegistrationNumber")}</FieldLabel>
        <Input
          value={barNumber}
          onChange={(event) => setBarNumber(event.target.value)}
          placeholder={t("citizenSettingsAdvocateRequestDialog_forExampleK12342020")}
        />
        {missingNumber ? (
          <FieldError>
            {t("citizenSettingsAdvocateRequestDialog_enterYourBarRegistrationNumber")}
          </FieldError>
        ) : null}
      </Field>
      <DocumentFileField
        missingMessage={t("citizenSettingsAdvocateRequestDialog_uploadYourBarCouncilId")}
        file={barId}
        onChange={setBarId}
        missing={tried}
        label={t("citizenSettingsAdvocateRequestDialog_barCouncilId")}
      />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {t("common_cancel")}
        </Button>
        <Button type="submit">{t("citizenSettingsAdvocateRequestDialog_sendRequest")}</Button>
      </DialogFooter>
    </form>
  );
}
