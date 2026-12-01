"use client";

import * as React from "react";
import { LockIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { notify } from "@/components/feedback";
import { SettingsLockedField } from "@/components/settings/settings-locked-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { mobileDisplayValue } from "@/lib/cases/witnesses";
import {
  detailsChangeProblems,
  detailsDiff,
  emailProblem,
  pendingDetailsChange,
  sendDetailsChange,
} from "@/lib/citizen-settings/account";
import { todayIso } from "@/lib/filing/format";
import { cn } from "@/lib/utils";

import { DIALOG_THIN_SCROLLBAR } from "./dialog-scrollbar";
import { DocumentFileField } from "./document-file-field";
import {
  useAdvocateBarDetails,
  useCitizenAccountSettings,
  useCitizenProfile,
} from "./use-citizen-account-settings";

type AdvocateSettingsDetailsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Edit account details: one window for everything on the Profile card that can change.
 * What the court approved the profile on goes to it as one request; the email saves
 * straight away. An entry window, so a click outside does not close it.
 */
export function AdvocateSettingsDetailsDialog({
  open,
  onOpenChange,
}: AdvocateSettingsDetailsDialogProps) {
  const t = useTranslations();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        pinned
        className="sm:max-w-2xl"
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{t("advocateSettingsDetailsDialog_editAccountDetails")}</DialogTitle>
        </DialogHeader>
        <DetailsForm onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

/* The form mounts with the window, so it opens on the details as they are now. */
function DetailsForm({ onDone }: { onDone: () => void }) {
  const t = useTranslations();
  const profile = useCitizenProfile();
  const bar = useAdvocateBarDetails();
  const [settings, update] = useCitizenAccountSettings();
  const waiting = Boolean(pendingDetailsChange(settings));
  const current = { name: profile.name, barNumber: bar.barNumber };
  const [name, setName] = React.useState(profile.name);
  const [barNumber, setBarNumber] = React.useState(bar.barNumber);
  const [file, setFile] = React.useState<File | null>(null);
  const [email, setEmail] = React.useState(profile.email);
  const [tried, setTried] = React.useState(false);

  const input = { name, barNumber, barIdFileName: file?.name };
  const barNumberChanged = barNumber.trim().toLowerCase() !== bar.barNumber.trim().toLowerCase();
  const courtChanges = waiting ? {} : detailsDiff(input, current);
  const sendsToCourt = Object.keys(courtChanges).length > 0;
  const newEmail = email.trim();
  const emailChanged = newEmail !== profile.email;
  const problems = tried && !waiting ? detailsChangeProblems(input, current) : [];
  const emailInvalid = tried && emailChanged && newEmail !== "" && emailProblem(newEmail) !== null;
  const nothing = tried && !sendsToCourt && !emailChanged;

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTried(true);
    if (!waiting && detailsChangeProblems(input, current).length > 0) return;
    if (emailChanged && newEmail !== "" && emailProblem(newEmail)) return;
    if (!sendsToCourt && !emailChanged) return;
    update((now) => {
      const withEmail = emailChanged ? { ...now, email: newEmail } : now;
      return sendsToCourt ? sendDetailsChange(withEmail, input, current, todayIso()) : withEmail;
    });
    notify.success(
      sendsToCourt && emailChanged
        ? t("advocateSettingsDetailsDialog_emailSavedRestSentToTheCourt")
        : sendsToCourt
          ? t("advocateSettingsDetailsDialog_sentToTheCourt")
          : t("advocateSettingsDetailsDialog_emailSaved"),
    );
    onDone();
  }

  return (
    <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      {/* Two groups, told apart by a hairline and a section break (gap-8), not headings:
          a heading per group sat as close to the first field as the fields to each other
          and was the size of the window title (owner, 2026-12-01). The court-approved group
          carries the Profile card's own lock note instead, at its end. */}
      <DialogBody className={cn("flex flex-col gap-6", DIALOG_THIN_SCROLLBAR)}>
        <FieldSet disabled={waiting} className="flex flex-col gap-4">
          {/* The group's name for screen readers; the same note shows at the end of
              the group, under the ID card (owner, 2026-12-01). */}
          <FieldLegend className="sr-only">
            {t("advocateSettingsProfile_courtApprovesNameAndBarDetails")}
          </FieldLegend>
          {waiting ? (
            <p className="text-caption font-normal text-muted-foreground">
              {t("advocateSettingsDetailsDialog_aRequestIsWaiting")}
            </p>
          ) : null}
          {/* Fields in pairs on a wider window, so it fits without scrolling (owner,
              2026-12-01); one column on a phone. */}
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <Field data-invalid={problems.includes("nameMissing")}>
              <FieldLabel>{t("advocateSettingsDetailsDialog_fullName")}</FieldLabel>
              <Input
                value={name}
                autoComplete="name"
                onChange={(event) => setName(event.target.value)}
              />
              {problems.includes("nameMissing") ? (
                <FieldError>{t("advocateSettingsDetailsDialog_enterYourName")}</FieldError>
              ) : null}
            </Field>
            <Field data-invalid={problems.includes("barNumberMissing")}>
              <FieldLabel>{t("advocateSettingsDetailsDialog_barRegistrationNumber")}</FieldLabel>
              <Input
                value={barNumber}
                className="tabular-nums"
                onChange={(event) => setBarNumber(event.target.value)}
              />
              {problems.includes("barNumberMissing") ? (
                <FieldError>{t("advocateSettingsDetailsDialog_enterYourBarNumber")}</FieldError>
              ) : null}
            </Field>
          </div>
          {waiting ? null : (
            <DocumentFileField
              missingMessage={t("advocateSettingsDetailsDialog_uploadYourBarCouncilId")}
              file={file}
              onChange={setFile}
              missing={problems.includes("fileMissing")}
              label={t("advocateSettingsDetailsDialog_newBarCouncilIdCard")}
              required={barNumberChanged}
            />
          )}
          {/* Closes the group it covers: name, Bar number and ID card (owner, 2026-12-01). */}
          {/* The size of the field notes beside it (“Used to sign in…”, FieldDescription). */}
          <p
            aria-hidden
            className="flex items-center gap-1.5 text-sm leading-normal font-normal text-muted-foreground"
          >
            <LockIcon className="size-4 shrink-0" />
            {t("advocateSettingsProfile_courtApprovesNameAndBarDetails")}
          </p>
        </FieldSet>

        <FieldSet className="grid items-start gap-4 border-t border-hairline pt-6 sm:grid-cols-2">
          <FieldLegend className="sr-only">
            {t("advocateSettingsDetailsDialog_contactDetails")}
          </FieldLegend>
          {/* Shown so it is plainly not forgotten, but read-only (fix list A3). */}
          <SettingsLockedField
            label={t("advocateSettingsDetailsDialog_mobileNumber")}
            value={mobileDisplayValue(profile.mobile)}
            note={t("advocateSettingsDetailsDialog_usedToSignInCantChange")}
          />
          <Field data-invalid={emailInvalid}>
            <FieldLabel>{t("advocateSettingsDetailsDialog_email")}</FieldLabel>
            <Input
              type="email"
              value={email}
              autoComplete="email"
              onChange={(event) => setEmail(event.target.value)}
            />
            {emailInvalid ? (
              <FieldError>
                {t("advocateSettingsDetailsDialog_enterAnEmailLikeNameExample")}
              </FieldError>
            ) : null}
          </Field>
        </FieldSet>

        {nothing ? (
          <p role="status" className="text-caption font-normal text-muted-foreground">
            {t("advocateSettingsDetailsDialog_nothingHasChanged")}
          </p>
        ) : null}
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {t("common_cancel")}
        </Button>
        {/* Says where the change goes (Abhiram, 2026-12-01); an email-only change
            goes nowhere, so it stays Save. */}
        <Button type="submit">
          {sendsToCourt
            ? t("advocateSettingsDetailsDialog_sendToScrutinyForApproval")
            : t("advocateSettingsDetailsDialog_save")}
        </Button>
      </DialogFooter>
    </form>
  );
}
