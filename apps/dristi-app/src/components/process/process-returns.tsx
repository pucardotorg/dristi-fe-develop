"use client";

import * as React from "react";
import { ExternalLinkIcon, FileIcon, PaperclipIcon, UploadIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Identifier } from "@/components/chrome/identifier";
import { StatusLine } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { SegmentedControl, SegmentedControlItem } from "@/components/ui/segmented-control";
import { Textarea } from "@/components/ui/textarea";
import type { MessageKey } from "@/i18n/messages";
import { translateText } from "@/i18n/translate-text";
import {
  isExecuted,
  outcomeLabel,
  processChannelLabel,
  processTypeInline,
  processTypeLabel,
  reasonsFor,
  returnProblem,
} from "@/lib/process/process";
import type { CourtProcess, ProcessReturn } from "@/lib/process/types";
import { useOpenProcessDocument } from "@/lib/process/use-open-process-document";
import type { ReturnReasonsLoad } from "@/lib/process/use-processes";
import { cn } from "@/lib/utils";

/** One cover's answer while the form is open. */
export type ReturnMark = {
  delivered?: boolean;
  reason: string;
  comment: string;
  fileName: string;
  /** Comment and file shown. */
  more: boolean;
};

/**
 * The form's state. `on` is the day the returns are recorded: the PRD keeps a status
 * date with every change but has no return date of its own to enter (§3.2, `DSP-08`),
 * so the form offers no date and records today.
 */
export type ReturnsState = { ids: string[]; on: string; marks: Record<string, ReturnMark> };

export function startReturns(ids: string[], today: string): ReturnsState {
  return {
    ids,
    on: today,
    marks: Object.fromEntries(
      ids.map((id) => [id, { reason: "", comment: "", fileName: "", more: false }]),
    ),
  };
}

/** The entries to record, or null while any cover still needs an answer. */
export function returnsToRecord(state: ReturnsState): ProcessReturn[] | null {
  const entries = state.ids.map((id) => {
    const mark = state.marks[id];
    return {
      id,
      delivered: mark.delivered,
      returnedOn: state.on,
      reason: mark.delivered === false ? mark.reason : undefined,
      comment: mark.comment,
      fileName: mark.fileName || undefined,
    };
  });
  if (entries.some((entry) => returnProblem(entry))) return null;
  /* Checked just above: every entry has an outcome. */
  return entries.map((entry) => ({ ...entry, delivered: entry.delivered === true }));
}

/**
 * The footer's one bulk act, from three covers while any is unanswered: marks every
 * unanswered cover delivered (or executed) and leaves answered ones alone. Null when it
 * is not offered.
 */
export function markAllAct(
  list: CourtProcess[],
  state: ReturnsState,
): { label: MessageKey; apply: () => ReturnsState } | null {
  const unanswered = list.filter((process) => state.marks[process.id].delivered === undefined);
  if (list.length < 3 || unanswered.length === 0) return null;
  const word = list.every(isExecuted) ? "executed" : list.some(isExecuted) ? "either" : "delivered";
  return {
    label: MARK_ALL[word],
    apply: () => {
      const marks = { ...state.marks };
      for (const process of unanswered)
        marks[process.id] = { ...marks[process.id], delivered: true, reason: "" };
      return { ...state, marks };
    },
  };
}

const MARK_ALL: Record<"delivered" | "executed" | "either", MessageKey> = {
  delivered: "processReturns_markAllDelivered",
  executed: "processReturns_markAllExecuted",
  either: "processReturns_markAllDeliveredOrExecuted",
};

/**
 * Record returns: one row per cover. Whose case, then the paper (its name opens the PDF
 * in a new tab), case number and channel. The outcome is a two-way switch, the same at
 * one row or forty, so a run of answers reads down one column. Not delivered opens a
 * well under the row with the reasons laid out (`DSP-09`); the paperclip adds a comment
 * and file to any outcome (`DSP-08`). The bulk act sits in the footer, beside what is
 * left to mark (`markAllAct`).
 */
export function ProcessReturnsForm({
  list,
  reasons,
  state,
  onChange,
}: {
  list: CourtProcess[];
  reasons: ReturnReasonsLoad;
  state: ReturnsState;
  onChange: (state: ReturnsState) => void;
}) {
  const t = useTranslations();
  const document = useOpenProcessDocument();

  const mark = (id: string, patch: Partial<ReturnMark>) =>
    onChange({ ...state, marks: { ...state.marks, [id]: { ...state.marks[id], ...patch } } });

  return (
    <div className="flex flex-col gap-4">
      {document.problem ? (
        <StatusLine tone={document.problem === "failed" ? "error" : "neutral"}>
          {document.problem === "failed"
            ? t("processReturns_documentFailed")
            : t("processReturns_documentNotConnected")}
        </StatusLine>
      ) : null}
      <ul className="flex flex-col">
        {list.map((process) => (
          <ReturnRow
            key={process.id}
            process={process}
            reasons={reasons}
            mark={state.marks[process.id]}
            onMark={(patch) => mark(process.id, patch)}
            onOpen={() => document.open(process.id)}
          />
        ))}
      </ul>
    </div>
  );
}

/** What stands in for the reasons while they can't be chosen. */
const REASONS_UNAVAILABLE: Record<Exclude<ReturnReasonsLoad["state"], "ready">, MessageKey> = {
  loading: "processReturns_reasonsLoading",
  "not-connected": "processReturns_reasonsNotConnected",
  failed: "processReturns_reasonsFailed",
};

function ReturnRow({
  process,
  reasons,
  mark,
  onMark,
  onOpen,
}: {
  process: CourtProcess;
  reasons: ReturnReasonsLoad;
  mark: ReturnMark;
  onMark: (patch: Partial<ReturnMark>) => void;
  onOpen: () => void;
}) {
  const t = useTranslations();
  const inline = t(processTypeInline(process.type));
  const reasonId = React.useId();
  const commentId = React.useId();
  const wellId = React.useId();
  const fileRef = React.useRef<HTMLInputElement>(null);
  const value = mark.delivered === true ? "yes" : mark.delivered === false ? "no" : "";
  const negative = mark.delivered === false;
  const open = negative || mark.more;

  return (
    <li className="flex flex-col gap-3 border-b border-hairline py-4 first:pt-0 last:border-b-0 last:pb-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-body-compact font-medium text-pretty">{process.caseName}</span>
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-body-compact text-muted-foreground tabular-nums">
            <Button
              type="button"
              variant="link"
              className="h-auto gap-1 px-0 text-body-compact"
              onClick={onOpen}
            >
              {t(processTypeLabel(process.type))}
              <ExternalLinkIcon aria-hidden className="size-3.5" />
              <span className="sr-only">{t("processReturns_opensInNewTab")}</span>
            </Button>
            <span aria-hidden>·</span>
            <Identifier value={process.caseNumber} label={t("processReturns_caseNumber")} />
            <span aria-hidden>·</span>
            <span>{t(processChannelLabel(process.channel))}</span>
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <SegmentedControl
            type="single"
            value={value}
            onValueChange={(next) => {
              if (next === "yes") onMark({ delivered: true, reason: "" });
              if (next === "no") onMark({ delivered: false });
            }}
            className="flex-1 sm:w-64 sm:flex-none"
            aria-label={t("processReturns_outcomeFor", {
              type: inline,
              caseNumber: process.caseNumber,
            })}
          >
            <SegmentedControlItem value="yes" className="flex-1">
              {t(outcomeLabel(process, true))}
            </SegmentedControlItem>
            <SegmentedControlItem value="no" className="flex-1">
              {t(outcomeLabel(process, false))}
            </SegmentedControlItem>
          </SegmentedControl>
          <Button
            type="button"
            variant={mark.more ? "secondary" : "ghost"}
            size="icon"
            aria-expanded={mark.more}
            aria-controls={open ? wellId : undefined}
            aria-label={t("processReturns_commentOrFileFor", { caseNumber: process.caseNumber })}
            onClick={() => onMark({ more: !mark.more })}
          >
            <PaperclipIcon aria-hidden />
          </Button>
        </div>
      </div>

      {open ? (
        <div id={wellId} className="flex flex-col gap-4 rounded-lg bg-surface-sunken p-4">
          {negative ? (
            <div className="flex flex-col gap-3">
              <span id={reasonId} className="text-body-compact font-medium">
                {t("processReturns_reason")}
              </span>
              {reasons.state === "ready" ? (
                <RadioGroup
                  aria-labelledby={reasonId}
                  value={mark.reason}
                  onValueChange={(reason) => onMark({ reason })}
                  className="grid gap-x-6 gap-y-3 sm:grid-cols-2"
                >
                  {reasonsFor(process, reasons.lists).map((reason) => {
                    const id = `${reasonId}-${reason}`;
                    return (
                      <div key={reason} className="flex items-center gap-3">
                        <RadioGroupItem id={id} value={reason} />
                        <Label htmlFor={id} className="text-body-compact font-normal">
                          {translateText(t, reason)}
                        </Label>
                      </div>
                    );
                  })}
                </RadioGroup>
              ) : (
                <StatusLine tone={reasons.state === "failed" ? "error" : "neutral"} still>
                  {t(REASONS_UNAVAILABLE[reasons.state])}
                </StatusLine>
              )}
            </div>
          ) : null}
          {mark.more ? (
            <div
              className={cn(
                "grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end",
                negative && "border-t border-hairline pt-4",
              )}
            >
              <Field>
                <FieldLabel htmlFor={commentId}>{t("processReturns_comment")}</FieldLabel>
                <Textarea
                  id={commentId}
                  rows={2}
                  value={mark.comment}
                  onChange={(event) => onMark({ comment: event.target.value })}
                />
              </Field>
              {mark.fileName ? (
                <span className="flex min-w-0 items-center gap-2 text-body-compact">
                  <FileIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 break-all">{mark.fileName}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t("processReturns_removeFile", { name: mark.fileName })}
                    onClick={() => onMark({ fileName: "" })}
                  >
                    <XIcon aria-hidden />
                  </Button>
                </span>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className="max-sm:w-full"
                  onClick={() => fileRef.current?.click()}
                >
                  <UploadIcon aria-hidden />
                  {t("processReturns_uploadFile")}
                </Button>
              )}
              <input
                ref={fileRef}
                type="file"
                hidden
                accept=".pdf,image/*"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) onMark({ fileName: file.name });
                }}
              />
            </div>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

/** The footer line: only what still stands between the clerk and Record. */
export function useReturnsTally(): (list: CourtProcess[], state: ReturnsState) => string {
  const t = useTranslations();
  return (list, state) => {
    const marks = list.map((process) => state.marks[process.id]);
    const open = marks.filter((mark) => mark.delivered === undefined).length;
    const needReason = marks.filter((mark) => mark.delivered === false && !mark.reason).length;
    return [
      open ? t("processReturns_leftToMark", { count: open }) : "",
      needReason ? t("processReturns_needReason", { count: needReason }) : "",
    ]
      .filter(Boolean)
      .join(" · ");
  };
}
