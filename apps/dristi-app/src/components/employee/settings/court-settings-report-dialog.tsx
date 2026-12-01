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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  PROBLEM_TOPICS,
  sendReport,
  type ProblemTopic,
} from "@/lib/employee/court-account-settings";
import { PROBLEM_TOPIC_LABEL } from "@/lib/employee/court-settings";
import { todayIsoDay } from "@/lib/employee/sign-process";

type CourtSettingsReportDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Report a problem: what it is about, the case if it is about one, and what happened. It
 * returns a reference to quote to the help desk. Who receives it is still open, so it is
 * kept with the login's reports. An entry window: a click outside does not close it.
 */
export function CourtSettingsReportDialog({ open, onOpenChange }: CourtSettingsReportDialogProps) {
  const t = useTranslations();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg" onInteractOutside={(event) => event.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{t("courtSettingsReportDialog_reportAProblem")}</DialogTitle>
          <DialogDescription>
            {t("courtSettingsReportDialog_youGetAReferenceToQuote")}
          </DialogDescription>
        </DialogHeader>
        <ReportForm onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function ReportForm({ onDone }: { onDone: () => void }) {
  const t = useTranslations();
  const [settings, update] = useCourtAccountSettings();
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
    const sent = sendReport(settings, { topic, caseNumber, details }, todayIsoDay());
    update(() => sent.settings);
    notify.success(
      t("courtSettingsReportDialog_reportSentReference", { reference: sent.reference }),
    );
    onDone();
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <Field data-invalid={missingTopic}>
        <FieldLabel>{t("courtSettingsReportDialog_whatIsItAbout")}</FieldLabel>
        <Select
          value={topic}
          onValueChange={(next) => setTopic(PROBLEM_TOPICS.find((id) => id === next) ?? "")}
        >
          <SelectTrigger className="w-full" aria-invalid={missingTopic || undefined}>
            <SelectValue placeholder={t("courtSettingsReportDialog_choose")} />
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
          <FieldError>{t("courtSettingsReportDialog_chooseWhatItIsAbout")}</FieldError>
        ) : null}
      </Field>
      <Field>
        <FieldLabel>{t("courtSettingsReportDialog_caseNumberIfAny")}</FieldLabel>
        <Input value={caseNumber} onChange={(event) => setCaseNumber(event.target.value)} />
      </Field>
      <Field data-invalid={missingDetails}>
        <FieldLabel>{t("courtSettingsReportDialog_describeTheProblem")}</FieldLabel>
        {/* About six lines: room for what they tried and what went wrong (Abhiram,
            2026-12-01). The textarea sizes to its content, so `rows` would not hold it. */}
        <Textarea
          className="min-h-36"
          value={details}
          placeholder={t("courtSettingsReportDialog_whatWereYouTryingToDo")}
          onChange={(event) => setDetails(event.target.value)}
        />
        {missingDetails ? (
          <FieldError>{t("courtSettingsReportDialog_describeWhatWentWrong")}</FieldError>
        ) : null}
      </Field>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {t("common_cancel")}
        </Button>
        <Button type="submit">{t("courtSettingsReportDialog_sendReport")}</Button>
      </DialogFooter>
    </form>
  );
}
