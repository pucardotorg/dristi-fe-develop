"use client";

import * as React from "react";
import { LockIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { notify } from "@/components/feedback";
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
import {
  detailsChangeProblems,
  detailsDiff,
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
 * Edit account details: what the court approved the profile on, sent to it as one request,
 * the window's one act. The email has a window of its own (owner, 9 Dec 2026, stakeholder
 * review A2/A3), so nothing here saves without the court. An entry window, so a click
 * outside does not close it.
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
  const [tried, setTried] = React.useState(false);

  const input = { name, barNumber, barIdFileName: file?.name };
  const barNumberChanged = barNumber.trim().toLowerCase() !== bar.barNumber.trim().toLowerCase();
  const courtChanges = waiting ? {} : detailsDiff(input, current);
  const sendsToCourt = Object.keys(courtChanges).length > 0;
  const problems = tried && !waiting ? detailsChangeProblems(input, current) : [];

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (waiting || !sendsToCourt) return;
    setTried(true);
    if (detailsChangeProblems(input, current).length > 0) return;
    update((now) => sendDetailsChange(now, input, current, todayIso()));
    notify.success(t("advocateSettingsDetailsDialog_sentForApproval"));
    onDone();
  }

  return (
    <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      {/* One group, what the court approves; it carries the Profile card's own lock note at
          its end rather than a heading (owner, 2026-12-01). */}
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
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {t("common_cancel")}
        </Button>
        {/* Says where the change goes (Abhiram, 2026-12-01). Off until a detail the court
            approves has changed, like the Search buttons (stakeholder review A1, 9 Dec 2026). */}
        <Button type="submit" disabled={waiting || !sendsToCourt}>
          {t("advocateSettingsDetailsDialog_sendToScrutinyForApproval")}
        </Button>
      </DialogFooter>
    </form>
  );
}
