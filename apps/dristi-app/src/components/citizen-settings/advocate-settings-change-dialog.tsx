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
import type { MessageKey } from "@/i18n/messages";
import { approvalChangeProblems, sendApprovalChange } from "@/lib/citizen-settings/account";
import type { ApprovalChangeKind } from "@/lib/citizen-settings/types";
import { todayIso } from "@/lib/filing/format";

import { BarCouncilIdField } from "./bar-council-id-field";
import { focusCitizenSettingsHeading } from "./citizen-settings-heading";
import { useCitizenAccountSettings } from "./use-citizen-account-settings";

type Copy = {
  title: MessageKey;
  valueLabel?: MessageKey;
  fileLabel?: MessageKey;
};

const COPY: Record<ApprovalChangeKind, Copy> = {
  name: {
    title: "advocateSettingsChangeDialog_changeYourName",
    valueLabel: "advocateSettingsChangeDialog_newName",
  },
  "bar-number": {
    title: "advocateSettingsChangeDialog_changeBarRegistrationNumber",
    valueLabel: "advocateSettingsChangeDialog_newBarRegistrationNumber",
    fileLabel: "advocateSettingsChangeDialog_barCouncilIdShowingTheNewNumber",
  },
  "bar-id": {
    title: "advocateSettingsChangeDialog_replaceBarCouncilId",
    fileLabel: "advocateSettingsChangeDialog_newBarCouncilId",
  },
};

type AdvocateSettingsChangeDialogProps = {
  kind: ApprovalChangeKind;
  /** The name or Bar registration number as it stands, which the new one must differ from. */
  current: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Ask the court to change what it approved: the name (it comes from the Bar register,
 * REG-18), the Bar registration number with the ID card that shows it, or the ID card
 * alone. The change waits for the court's approval. An entry window: a click outside does
 * not close it.
 */
export function AdvocateSettingsChangeDialog({
  kind,
  current,
  open,
  onOpenChange,
}: AdvocateSettingsChangeDialogProps) {
  const t = useTranslations();
  /* A sent change takes the button that opened this window with it. */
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
          <DialogTitle>{t(COPY[kind].title)}</DialogTitle>
          <DialogDescription>
            {t("advocateSettingsChangeDialog_theCourtApprovesItBeforeIt")}
          </DialogDescription>
        </DialogHeader>
        <ChangeForm
          kind={kind}
          current={current}
          onSent={() => {
            sent.current = true;
          }}
          onDone={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

type ChangeFormProps = {
  kind: ApprovalChangeKind;
  current: string;
  onSent: () => void;
  onDone: () => void;
};

function ChangeForm({ kind, current, onSent, onDone }: ChangeFormProps) {
  const t = useTranslations();
  const [, update] = useCitizenAccountSettings();
  const [value, setValue] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const [tried, setTried] = React.useState(false);
  const input = { kind, value, fileName: file?.name };
  const problems = tried ? approvalChangeProblems(input, current) : [];
  const copy = COPY[kind];

  const valueError = problems.includes("valueMissing")
    ? kind === "name"
      ? t("advocateSettingsChangeDialog_enterTheNewName")
      : t("advocateSettingsChangeDialog_enterTheNewNumber")
    : problems.includes("sameValue")
      ? kind === "name"
        ? t("advocateSettingsChangeDialog_thisIsYourNameNow")
        : t("advocateSettingsChangeDialog_thisIsYourNumberNow")
      : null;

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTried(true);
    if (approvalChangeProblems(input, current).length > 0) return;
    update((settings) => sendApprovalChange(settings, input, todayIso()));
    notify.success(t("advocateSettingsChangeDialog_sentForApproval"));
    onSent();
    onDone();
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      {copy.valueLabel ? (
        <Field data-invalid={Boolean(valueError)}>
          <FieldLabel>{t(copy.valueLabel)}</FieldLabel>
          <Input
            value={value}
            autoComplete={kind === "name" ? "name" : undefined}
            onChange={(event) => setValue(event.target.value)}
            placeholder={
              kind === "bar-number"
                ? t("advocateSettingsChangeDialog_forExampleK12342020")
                : undefined
            }
          />
          {valueError ? <FieldError>{valueError}</FieldError> : null}
        </Field>
      ) : null}
      {copy.fileLabel ? (
        <BarCouncilIdField
          file={file}
          onChange={setFile}
          missing={problems.includes("fileMissing")}
          label={t(copy.fileLabel)}
        />
      ) : null}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {t("common_cancel")}
        </Button>
        <Button type="submit">{t("advocateSettingsChangeDialog_sendForApproval")}</Button>
      </DialogFooter>
    </form>
  );
}
