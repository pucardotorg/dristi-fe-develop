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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { PROBLEM_TOPICS, sendReport } from "@/lib/citizen-settings/account";
import { PROBLEM_TOPIC_LABEL } from "@/lib/citizen-settings/settings-sections";
import type { ProblemTopic } from "@/lib/citizen-settings/types";
import { todayIso } from "@/lib/filing/format";

import { useCitizenAccountSettings } from "./use-citizen-account-settings";

type CitizenSettingsReportDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Report a problem: what it is about, the case if it is about one, and what happened. It
 * returns a reference to quote to the help desk. Who receives it is still open, so it is
 * kept with the account's reports. An entry window: a click outside does not close it.
 */
export function CitizenSettingsReportDialog({
  open,
  onOpenChange,
}: CitizenSettingsReportDialogProps) {
  const t = useTranslations();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg" onInteractOutside={(event) => event.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{t("citizenSettingsReportDialog_reportAProblem")}</DialogTitle>
          <DialogDescription>
            {t("citizenSettingsReportDialog_youGetAReferenceToQuote")}
          </DialogDescription>
        </DialogHeader>
        <ReportForm onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function ReportForm({ onDone }: { onDone: () => void }) {
  const t = useTranslations();
  const [settings, update] = useCitizenAccountSettings();
  const [topic, setTopic] = React.useState<ProblemTopic | "">("");
  const [caseNumber, setCaseNumber] = React.useState("");
  const [details, setDetails] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const missingTopic = tried && !topic;
  const missingDetails = tried && !details.trim();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTried(true);
    if (!topic || !details.trim()) return;
    const sent = sendReport(settings, { topic, caseNumber, details }, todayIso());
    update(() => sent.settings);
    notify.success(
      t("citizenSettingsReportDialog_reportSentReference", { reference: sent.reference }),
    );
    onDone();
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <Field data-invalid={missingTopic}>
        <FieldLabel>{t("citizenSettingsReportDialog_whatIsItAbout")}</FieldLabel>
        <Select
          value={topic}
          onValueChange={(next) => setTopic(PROBLEM_TOPICS.find((id) => id === next) ?? "")}
        >
          <SelectTrigger className="w-full" aria-invalid={missingTopic || undefined}>
            <SelectValue placeholder={t("citizenSettingsReportDialog_choose")} />
          </SelectTrigger>
          <SelectContent>
            {PROBLEM_TOPICS.map((id) => (
              <SelectItem key={id} value={id}>
                {t(PROBLEM_TOPIC_LABEL[id])}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {missingTopic ? (
          <FieldError>{t("citizenSettingsReportDialog_chooseWhatItIsAbout")}</FieldError>
        ) : null}
      </Field>
      <Field>
        <FieldLabel>{t("citizenSettingsReportDialog_caseNumberIfAny")}</FieldLabel>
        <Input value={caseNumber} onChange={(event) => setCaseNumber(event.target.value)} />
      </Field>
      <Field data-invalid={missingDetails}>
        <FieldLabel>{t("citizenSettingsReportDialog_describeTheProblem")}</FieldLabel>
        {/* About six lines: room for what they tried and what went wrong (Abhiram,
            2026-12-01). The textarea sizes to its content, so `rows` would not hold it. */}
        <Textarea
          className="min-h-36"
          value={details}
          placeholder={t("citizenSettingsReportDialog_whatWereYouTryingToDo")}
          onChange={(event) => setDetails(event.target.value)}
        />
        {missingDetails ? (
          <FieldError>{t("citizenSettingsReportDialog_describeWhatWentWrong")}</FieldError>
        ) : null}
      </Field>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {t("common_cancel")}
        </Button>
        <Button type="submit">{t("citizenSettingsReportDialog_sendReport")}</Button>
      </DialogFooter>
    </form>
  );
}
