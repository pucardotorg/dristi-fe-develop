"use client";

import * as React from "react";
import { FileIcon, UploadIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Identifier } from "@/components/chrome/identifier";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Field, FieldLabel } from "@/components/ui/field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { SegmentedControl, SegmentedControlItem } from "@/components/ui/segmented-control";
import { Textarea } from "@/components/ui/textarea";
import type { MessageKey } from "@/i18n/messages";
import { translateText } from "@/i18n/translate-text";
import { isoDay, parseIsoDay } from "@/lib/employee/hearings";
import {
  formatShortDay,
  isExecuted,
  outcomeLabel,
  processChannelLabel,
  processTypeInline,
  processTypeLabel,
  reasonsFor,
  returnProblem,
} from "@/lib/process/process";
import type { CourtProcess, ProcessReturn } from "@/lib/process/types";
import type { ReturnReasonsLoad } from "@/lib/process/use-processes";

/** One cover's answer while the form is open. */
export type ReturnMark = {
  delivered?: boolean;
  reason: string;
  comment: string;
  fileName: string;
  /** A day of its own; empty means the form's date. */
  on: string;
  /** Comment, file and date shown. */
  more: boolean;
};

export type ReturnsState = { ids: string[]; on: string; marks: Record<string, ReturnMark> };

export function startReturns(ids: string[], today: string): ReturnsState {
  return {
    ids,
    on: today,
    marks: Object.fromEntries(
      ids.map((id) => [id, { reason: "", comment: "", fileName: "", on: "", more: false }]),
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
      returnedOn: mark.on || state.on,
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
 * Record returns: one row per cover — who and what on the left, the outcome as a two-way
 * switch on the right, the reason right under a negative outcome (`DSP-09`). Comment, file
 * and a different date per cover sit behind one link (`DSP-08`). "Mark the rest
 * delivered" fills only the covers not yet answered; the tally in the footer says what it
 * did. The same rows serve one return or forty.
 */
export function ProcessReturnsForm({
  list,
  reasons,
  state,
  today,
  onChange,
  onView,
}: {
  list: CourtProcess[];
  reasons: ReturnReasonsLoad;
  state: ReturnsState;
  today: string;
  onChange: (state: ReturnsState) => void;
  onView: (id: string) => void;
}) {
  const t = useTranslations();
  const one = list.length === 1;
  const unanswered = list.filter((process) => state.marks[process.id].delivered === undefined);
  const restWord = list.every(isExecuted)
    ? "processReturns_markRestExecuted"
    : list.some(isExecuted)
      ? "processReturns_markRestDeliveredOrExecuted"
      : "processReturns_markRestDelivered";

  const mark = (id: string, patch: Partial<ReturnMark>) =>
    onChange({ ...state, marks: { ...state.marks, [id]: { ...state.marks[id], ...patch } } });

  return (
    <div className="flex flex-col">
      {/* The shared date and the fill-the-rest act set every cover below, so a hairline
          keeps them apart from the first cover's own facts. */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-hairline pb-4">
        <ReturnedOn
          id="returns-on"
          label={t("processReturns_returnedOn")}
          value={state.on}
          today={today}
          onChange={(on) => onChange({ ...state, on })}
        />
        {one ? null : (
          <Button
            type="button"
            variant="outline"
            disabled={unanswered.length === 0}
            onClick={() => {
              const marks = { ...state.marks };
              for (const process of unanswered)
                marks[process.id] = { ...marks[process.id], delivered: true };
              onChange({ ...state, marks });
            }}
          >
            {t(restWord)}
          </Button>
        )}
      </div>
      <ul className="flex flex-col">
        {list.map((process) => (
          <ReturnRow
            key={process.id}
            process={process}
            reasons={reasons}
            mark={state.marks[process.id]}
            formOn={state.on}
            one={one}
            today={today}
            onMark={(patch) => mark(process.id, patch)}
            onView={() => onView(process.id)}
          />
        ))}
      </ul>
    </div>
  );
}

/** The reason list's first line: the choice, or why there is nothing to choose yet. */
const REASONS_PLACEHOLDER: Record<ReturnReasonsLoad["state"], MessageKey> = {
  ready: "processReturns_chooseReason",
  loading: "processReturns_reasonsLoading",
  "not-connected": "processReturns_reasonsNotConnected",
  failed: "processReturns_reasonsFailed",
};

function ReturnRow({
  process,
  reasons,
  mark,
  formOn,
  one,
  today,
  onMark,
  onView,
}: {
  process: CourtProcess;
  reasons: ReturnReasonsLoad;
  mark: ReturnMark;
  formOn: string;
  one: boolean;
  today: string;
  onMark: (patch: Partial<ReturnMark>) => void;
  onView: () => void;
}) {
  const t = useTranslations();
  const type = t(processTypeLabel(process.type));
  const inline = t(processTypeInline(process.type));
  const reasonId = React.useId();
  const commentId = React.useId();
  const fileRef = React.useRef<HTMLInputElement>(null);
  const value = mark.delivered === true ? "yes" : mark.delivered === false ? "no" : "";

  return (
    <li className="flex flex-col gap-3 border-b border-hairline py-4 last:border-b-0 last:pb-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-0.5 text-body-compact">
          <span className="flex flex-wrap items-baseline gap-x-2">
            <strong className="font-semibold">{type}</strong>
            <Identifier value={process.caseNumber} label={t("processReturns_caseNumber")} />
          </span>
          {/* Two lines: which paper, then whose case and how it went. The day it was
              sent is left out: every cover here was sent, and the clerk matches the
              envelope by case number. */}
          <span className="text-muted-foreground tabular-nums">
            {process.caseName} · {t(processChannelLabel(process.channel))}
            {!one && mark.on && mark.on !== formOn
              ? ` · ${t("processReturns_returnedOnDay", { day: formatShortDay(mark.on) })}`
              : ""}
          </span>
          {/* Under the facts they act on, not under the taller answer column. */}
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
            {mark.more ? null : (
              <Button
                type="button"
                variant="link"
                className="h-auto px-0"
                onClick={() => onMark({ more: true })}
              >
                {one
                  ? t("processReturns_addCommentOrFile")
                  : t("processReturns_addCommentFileOrDate")}
              </Button>
            )}
            <Button type="button" variant="link" className="h-auto px-0" onClick={onView}>
              {t("processReturns_view", { type: inline })}
              <span className="sr-only"> {process.caseNumber}</span>
            </Button>
          </div>
        </div>
        {/* One width for the switch and the reason under it, so their edges line up
            from cover to cover. */}
        <div className="flex w-full shrink-0 flex-col gap-2 sm:w-64">
          <SegmentedControl
            type="single"
            value={value}
            onValueChange={(next) => {
              if (next === "yes") onMark({ delivered: true, reason: "" });
              if (next === "no") onMark({ delivered: false });
            }}
            className="w-full"
            aria-label={t("processReturns_outcomeFor", {
              type: inline,
              caseNumber: process.caseNumber,
            })}
          >
            <SegmentedControlItem value="yes" className="flex-1 px-3">
              {t(outcomeLabel(process, true))}
            </SegmentedControlItem>
            <SegmentedControlItem value="no" className="flex-1 px-3">
              {t(outcomeLabel(process, false))}
            </SegmentedControlItem>
          </SegmentedControl>
          {mark.delivered === false ? (
            <Field className="w-full">
              <FieldLabel htmlFor={reasonId} className="sr-only">
                {t("processReturns_reasonFor", { caseNumber: process.caseNumber })}
              </FieldLabel>
              <NativeSelect
                id={reasonId}
                value={mark.reason}
                onChange={(event) => onMark({ reason: event.target.value })}
                className="w-full"
                aria-label={t("processReturns_reasonFor", { caseNumber: process.caseNumber })}
                disabled={reasons.state !== "ready"}
              >
                <NativeSelectOption value="">
                  {t(REASONS_PLACEHOLDER[reasons.state])}
                </NativeSelectOption>
                {reasons.state === "ready"
                  ? reasonsFor(process, reasons.lists).map((reason) => (
                      <NativeSelectOption key={reason} value={reason}>
                        {translateText(t, reason)}
                      </NativeSelectOption>
                    ))
                  : null}
              </NativeSelect>
            </Field>
          ) : null}
        </div>
      </div>

      {/* Opened only by choice, so nothing in it is marked optional. The date and the
          file share a line; the note takes the width under them. */}
      {mark.more ? (
        <div className="grid gap-4 rounded-lg bg-surface-sunken p-4 sm:grid-cols-2">
          {one ? null : (
            <ReturnedOn
              id={`returned-${process.id}`}
              label={t("processReturns_returnedOn")}
              value={mark.on || formOn}
              today={today}
              onChange={(on) => onMark({ on })}
            />
          )}
          <div className="flex flex-col gap-2">
            <span className="text-body-compact font-medium">
              {t("processReturns_supportingFile")}
            </span>
            {mark.fileName ? (
              <span className="flex items-center gap-2 text-body-compact">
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
                className="w-fit"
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
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor={commentId}>{t("processReturns_comment")}</FieldLabel>
            <Textarea
              id={commentId}
              rows={2}
              value={mark.comment}
              onChange={(event) => onMark({ comment: event.target.value })}
            />
          </Field>
        </div>
      ) : null}
    </li>
  );
}

/** A return's date: today or earlier. A later day is put back to today. */
function ReturnedOn({
  id,
  label,
  value,
  today,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  today: string;
  onChange: (day: string) => void;
}) {
  return (
    <Field className="w-full sm:w-fit">
      <FieldLabel id={id}>{label}</FieldLabel>
      <div role="group" aria-labelledby={id}>
        <DatePicker
          value={parseIsoDay(value)}
          onValueChange={(date) => {
            const day = date ? isoDay(date) : today;
            onChange(day > today ? today : day);
          }}
          className="w-full sm:w-60"
        />
      </div>
    </Field>
  );
}

/** The footer tally: "6 delivered · 1 needs a reason · 2 to answer". */
export function useReturnsTally(): (list: CourtProcess[], state: ReturnsState) => string {
  const t = useTranslations();
  return (list, state) => {
    if (list.length < 2) return "";
    const marks = list.map((process) => state.marks[process.id]);
    const yes = marks.filter((mark) => mark.delivered === true).length;
    const no = marks.filter((mark) => mark.delivered === false && mark.reason).length;
    const needsReason = marks.filter((mark) => mark.delivered === false && !mark.reason).length;
    const open = marks.filter((mark) => mark.delivered === undefined).length;
    const allExecuted = list.every(isExecuted);
    const anyExecuted = list.some(isExecuted);
    const yesKey = allExecuted
      ? "processReturns_tallyExecuted"
      : anyExecuted
        ? "processReturns_tallyDeliveredOrExecuted"
        : "processReturns_tallyDelivered";
    const noKey = allExecuted
      ? "processReturns_tallyNotExecuted"
      : anyExecuted
        ? "processReturns_tallyNegative"
        : "processReturns_tallyNotDelivered";
    return [
      yes ? t(yesKey, { count: yes }) : "",
      no ? t(noKey, { count: no }) : "",
      needsReason ? t("processReturns_tallyNeedsReason", { count: needsReason }) : "",
      open ? t("processReturns_tallyOpen", { count: open }) : "",
    ]
      .filter(Boolean)
      .join(" · ");
  };
}
