"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { useCourtAccountSettings } from "@/components/employee/use-court-account-settings";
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
import { Textarea } from "@/components/ui/textarea";
import { sendRequest, type SettingsRequestKind } from "@/lib/employee/court-account-settings";
import { todayIsoDay } from "@/lib/employee/sign-process";

import { focusCourtSettingsHeading } from "./court-settings-heading";

type CourtSettingsRequestDialogProps = {
  kind: SettingsRequestKind;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Ask the court to change a staff record: courtrooms and roles. An entry window, so a
 * click outside does not close it and lose what was typed.
 */
export function CourtSettingsRequestDialog({
  kind,
  open,
  onOpenChange,
}: CourtSettingsRequestDialogProps) {
  const t = useTranslations();
  /* A sent request hides the button that opened this window. */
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
          focusCourtSettingsHeading();
        }}
      >
        <DialogHeader>
          <DialogTitle>
            {t("courtSettingsRequestDialog_requestAChangeToYourCourtrooms")}
          </DialogTitle>
          <DialogDescription>
            {t("courtSettingsRequestDialog_theCourtMakesTheChangeIn")}
          </DialogDescription>
        </DialogHeader>
        <RequestForm
          kind={kind}
          onSent={() => {
            sent.current = true;
          }}
          onDone={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

/* The form mounts with the window, so it opens empty each time. */
type RequestFormProps = {
  kind: SettingsRequestKind;
  onSent: () => void;
  onDone: () => void;
};

function RequestForm({ kind, onSent, onDone }: RequestFormProps) {
  const t = useTranslations();
  const [, update] = useCourtAccountSettings();
  const [value, setValue] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const missingValue = tried && !value.trim();
  const missingReason = tried && !reason.trim();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTried(true);
    if (!value.trim() || !reason.trim()) return;
    update((settings) => sendRequest(settings, { kind, value, reason }, todayIsoDay()));
    notify.success(t("courtSettingsRequestDialog_requestSentToTheCourt"));
    onSent();
    onDone();
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <Field data-invalid={missingValue}>
        <FieldLabel>{t("courtSettingsRequestDialog_whatShouldChange")}</FieldLabel>
        <Textarea
          rows={3}
          placeholder={t("courtSettingsRequestDialog_forExampleAddJmfcCourt2")}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
        {missingValue ? (
          <FieldError>{t("courtSettingsRequestDialog_sayWhatShouldChange")}</FieldError>
        ) : null}
      </Field>

      <Field data-invalid={missingReason}>
        <FieldLabel>{t("courtSettingsRequestDialog_reason")}</FieldLabel>
        {/* Taller than "What should change": the reason is the longer answer (owner,
            2026-12-07). The textarea sizes to its content, so `rows` would not hold it. */}
        <Textarea
          className="min-h-28"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
        {missingReason ? (
          <FieldError>{t("courtSettingsRequestDialog_giveAReason")}</FieldError>
        ) : null}
      </Field>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {t("common_cancel")}
        </Button>
        <Button type="submit">{t("courtSettingsRequestDialog_sendRequest")}</Button>
      </DialogFooter>
    </form>
  );
}
