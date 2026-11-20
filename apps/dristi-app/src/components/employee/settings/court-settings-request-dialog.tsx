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
import { Field, FieldError, FieldLabel, FieldSet, FieldLegend } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import {
  sendRequest,
  type ProfileField,
  type SettingsRequestKind,
} from "@/lib/employee/court-account-settings";
import { todayIsoDay } from "@/lib/employee/sign-process";

import { focusCourtSettingsHeading } from "./court-settings-heading";

type CourtSettingsRequestDialogProps = {
  kind: SettingsRequestKind;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Ask the court to change a staff record: a profile detail, or courtrooms and roles. An
 * entry window, so a click outside does not close it and lose what was typed.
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
            {kind === "profile"
              ? t("courtSettingsRequestDialog_requestAChangeToYourProfile")
              : t("courtSettingsRequestDialog_requestAChangeToYourCourtrooms")}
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
  const [field, setField] = React.useState<ProfileField>("name");
  const [value, setValue] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const missingValue = tried && !value.trim();
  const missingReason = tried && !reason.trim();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTried(true);
    if (!value.trim() || !reason.trim()) return;
    update((settings) => sendRequest(settings, { kind, field, value, reason }, todayIsoDay()));
    notify.success(t("courtSettingsRequestDialog_requestSentToTheCourt"));
    onSent();
    onDone();
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      {kind === "profile" ? (
        <FieldSet>
          <FieldLegend variant="label">{t("courtSettingsRequestDialog_whatToChange")}</FieldLegend>
          <RadioGroup
            value={field}
            onValueChange={(next) => setField(next === "designation" ? "designation" : "name")}
            className="flex flex-wrap gap-x-6 gap-y-2"
          >
            <label className="flex items-center gap-2 text-body">
              <RadioGroupItem value="name" />
              {t("courtSettingsRequestDialog_name")}
            </label>
            <label className="flex items-center gap-2 text-body">
              <RadioGroupItem value="designation" />
              {t("courtSettingsRequestDialog_designation")}
            </label>
          </RadioGroup>
        </FieldSet>
      ) : null}

      <Field data-invalid={missingValue}>
        <FieldLabel>
          {kind === "profile"
            ? field === "name"
              ? t("courtSettingsRequestDialog_newName")
              : t("courtSettingsRequestDialog_newDesignation")
            : t("courtSettingsRequestDialog_whatShouldChange")}
        </FieldLabel>
        {kind === "profile" ? (
          <Input value={value} onChange={(event) => setValue(event.target.value)} />
        ) : (
          <Textarea
            rows={3}
            placeholder={t("courtSettingsRequestDialog_forExampleAddJmfcCourt2")}
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        )}
        {missingValue ? (
          <FieldError>{t("courtSettingsRequestDialog_sayWhatShouldChange")}</FieldError>
        ) : null}
      </Field>

      <Field data-invalid={missingReason}>
        <FieldLabel>{t("courtSettingsRequestDialog_reason")}</FieldLabel>
        <Textarea rows={3} value={reason} onChange={(event) => setReason(event.target.value)} />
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
