"use client";

import * as React from "react";
import { CheckIcon, LockIcon } from "lucide-react";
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
 * What the court approved the profile on goes to it as one request, the window's one act;
 * the email saves itself when the field is left. An entry window, so a click outside does
 * not close it.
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
        className="sm:max-w-lg"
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
  /** The email field was left with an address that is not one: its error shows. */
  const [emailTried, setEmailTried] = React.useState(false);
  /** The email was saved and not edited since: the field says so. */
  const [emailSaved, setEmailSaved] = React.useState(false);

  const input = { name, barNumber, barIdFileName: file?.name };
  const barNumberChanged = barNumber.trim().toLowerCase() !== bar.barNumber.trim().toLowerCase();
  const courtChanges = waiting ? {} : detailsDiff(input, current);
  const sendsToCourt = Object.keys(courtChanges).length > 0;
  const newEmail = email.trim();
  const emailChanged = newEmail !== profile.email;
  const problems = tried && !waiting ? detailsChangeProblems(input, current) : [];
  const emailInvalid = emailTried && newEmail !== "" && emailProblem(newEmail) !== null;
  const nothing = tried && !sendsToCourt;

  /**
   * The email needs no approval, so it saves itself when the field is left, and the
   * window's button is only ever the court request (owner, 2026-12-07). An address that
   * is not one stays unsaved, with its error. True when something was saved.
   */
  function saveEmail(): boolean {
    if (!emailChanged) return false;
    if (newEmail !== "" && emailProblem(newEmail)) {
      setEmailTried(true);
      return false;
    }
    update((now) => ({ ...now, email: newEmail }));
    setEmailSaved(true);
    return true;
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Enter in the email field submits without leaving it: save it first, and stop there
    // when it was the only change.
    if (saveEmail() && !sendsToCourt) return;
    setTried(true);
    if (!waiting && detailsChangeProblems(input, current).length > 0) return;
    if (!sendsToCourt) return;
    update((now) => sendDetailsChange(now, input, current, todayIso()));
    notify.success(t("advocateSettingsDetailsDialog_sentToTheCourt"));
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

        <FieldSet className="flex flex-col gap-4 border-t border-hairline pt-6">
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
              onChange={(event) => {
                setEmail(event.target.value);
                setEmailSaved(false);
                setEmailTried(false);
              }}
              onBlur={saveEmail}
            />
            {emailInvalid ? (
              <FieldError>
                {t("advocateSettingsDetailsDialog_enterAnEmailLikeNameExample")}
              </FieldError>
            ) : (
              <p
                role="status"
                className="flex min-h-5 items-center gap-1.5 text-sm leading-normal text-muted-foreground"
              >
                {emailSaved ? (
                  <>
                    <CheckIcon aria-hidden className="size-4 shrink-0 text-success-ink" />
                    {t("advocateSettingsDetailsDialog_emailSaved")}
                  </>
                ) : null}
              </p>
            )}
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
        {/* Says where the change goes (Abhiram, 2026-12-01). Always the court request:
            the email saves itself (owner, 2026-12-07). */}
        <Button type="submit" disabled={waiting}>
          {t("advocateSettingsDetailsDialog_sendToScrutinyForApproval")}
        </Button>
      </DialogFooter>
    </form>
  );
}
