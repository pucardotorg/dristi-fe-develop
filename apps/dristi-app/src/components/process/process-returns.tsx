"use client";

import * as React from "react";
import {
  CheckCheckIcon,
  CheckIcon,
  ExternalLinkIcon,
  FileIcon,
  PlusIcon,
  UploadIcon,
  XIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { Identifier } from "@/components/chrome/identifier";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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

type OutcomeWord = "delivered" | "executed" | "either";

const MARK_ALL: Record<OutcomeWord, MessageKey> = {
  delivered: "processReturns_markAllDelivered",
  executed: "processReturns_markAllExecuted",
  either: "processReturns_markAllDeliveredOrExecuted",
};

const MARK_OTHERS: Record<OutcomeWord, MessageKey> = {
  delivered: "processReturns_markOthersDelivered",
  executed: "processReturns_markOthersExecuted",
  either: "processReturns_markOthersDeliveredOrExecuted",
};

/**
 * Record returns: one row per cover. Whose case on top, then the paper (which opens in a
 * tab of its own, so the form stays put), its case number and channel. The outcome is
 * one choice on the right: delivered, or not delivered for a stated reason (`DSP-09`),
 * so a negative outcome can never be left without its reason. Comment, file and a
 * different date per cover sit behind one quiet button (`DSP-08`). Above the rows, one
 * act fills every cover still unmarked; it names how many it will touch.
 */
export function ProcessReturnsForm({
  list,
  reasons,
  state,
  today,
  onChange,
}: {
  list: CourtProcess[];
  reasons: ReturnReasonsLoad;
  state: ReturnsState;
  today: string;
  onChange: (state: ReturnsState) => void;
}) {
  const t = useTranslations();
  const one = list.length === 1;
  const unanswered = list.filter((process) => state.marks[process.id].delivered === undefined);
  const word: OutcomeWord = list.every(isExecuted)
    ? "executed"
    : list.some(isExecuted)
      ? "either"
      : "delivered";
  /* Shown only when it saves a click: two or more covers still unmarked. */
  const fill =
    unanswered.length < 2
      ? null
      : unanswered.length === list.length
        ? t(MARK_ALL[word])
        : t(MARK_OTHERS[word], { count: unanswered.length });

  const mark = (id: string, patch: Partial<ReturnMark>) =>
    onChange({ ...state, marks: { ...state.marks, [id]: { ...state.marks[id], ...patch } } });

  return (
    <div className="flex flex-col gap-6">
      <ReturnedOn
        id="returns-on"
        label={t("processReturns_returnedOn")}
        value={state.on}
        today={today}
        onChange={(on) => onChange({ ...state, on })}
      />
      <section aria-labelledby="returns-list" className="flex flex-col">
        <div className="flex min-h-9 items-center justify-between gap-3 border-b border-hairline pb-2">
          <h3 id="returns-list" className="text-body-compact font-medium text-muted-foreground">
            {one
              ? t("processReturns_listOne")
              : t("processReturns_listMany", { count: list.length })}
          </h3>
          {fill ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="-mr-3"
              onClick={() => {
                const marks = { ...state.marks };
                for (const process of unanswered)
                  marks[process.id] = { ...marks[process.id], delivered: true, reason: "" };
                onChange({ ...state, marks });
              }}
            >
              <CheckCheckIcon aria-hidden />
              {fill}
            </Button>
          ) : null}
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
            />
          ))}
        </ul>
      </section>
    </div>
  );
}

/** The outcome list's line while the reasons can't be chosen yet. */
const REASONS_UNAVAILABLE: Record<Exclude<ReturnReasonsLoad["state"], "ready">, MessageKey> = {
  loading: "processReturns_reasonsLoading",
  "not-connected": "processReturns_reasonsNotConnected",
  failed: "processReturns_reasonsFailed",
};

const DELIVERED = "delivered";
const REASON = "reason:";

function ReturnRow({
  process,
  reasons,
  mark,
  formOn,
  one,
  today,
  onMark,
}: {
  process: CourtProcess;
  reasons: ReturnReasonsLoad;
  mark: ReturnMark;
  formOn: string;
  one: boolean;
  today: string;
  onMark: (patch: Partial<ReturnMark>) => void;
}) {
  const t = useTranslations();
  const type = t(processTypeLabel(process.type));
  const inline = t(processTypeInline(process.type));
  const commentId = React.useId();
  const fileRef = React.useRef<HTMLInputElement>(null);
  const yes = t(outcomeLabel(process, true));
  const no = t(outcomeLabel(process, false));
  const value =
    mark.delivered === true
      ? DELIVERED
      : mark.delivered === false && mark.reason
        ? `${REASON}${mark.reason}`
        : "";
  const shown =
    mark.delivered === true
      ? yes
      : mark.delivered === false && mark.reason
        ? `${no} · ${translateText(t, mark.reason)}`
        : null;
  const ownDay = !one && mark.on && mark.on !== formOn;

  return (
    <li className="flex flex-col gap-3 border-b border-hairline py-4 last:border-b-0 last:pb-0">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_16rem] sm:items-center sm:gap-6">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-body-compact font-medium text-pretty">{process.caseName}</span>
          {/* The paper's name opens it in a new tab, so the form keeps every answer. */}
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-body-compact text-muted-foreground tabular-nums">
            <a
              href={`/employee/sign-process/${encodeURIComponent(process.id)}`}
              target="_blank"
              rel="noopener"
              className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              {type}
              <ExternalLinkIcon aria-hidden className="size-3.5" />
              <span className="sr-only">{t("processReturns_opensInNewTab")}</span>
            </a>
            <span aria-hidden>·</span>
            <Identifier value={process.caseNumber} label={t("processReturns_caseNumber")} />
            <span aria-hidden>·</span>
            <span>{t(processChannelLabel(process.channel))}</span>
            {ownDay ? (
              <>
                <span aria-hidden>·</span>
                <span>{t("processReturns_returnedOnDay", { day: formatShortDay(mark.on) })}</span>
              </>
            ) : null}
          </span>
        </div>
        <Select
          value={value}
          onValueChange={(next) => {
            if (next === DELIVERED) onMark({ delivered: true, reason: "" });
            else if (next.startsWith(REASON))
              onMark({ delivered: false, reason: next.slice(REASON.length) });
          }}
        >
          <SelectTrigger
            className="w-full"
            aria-label={t("processReturns_outcomeFor", {
              type: inline,
              caseNumber: process.caseNumber,
            })}
          >
            <SelectValue placeholder={t("processReturns_chooseOutcome")}>
              {shown ? (
                <span className="flex min-w-0 items-center gap-2">
                  {mark.delivered ? (
                    <CheckIcon aria-hidden className="size-4 text-success-ink" />
                  ) : (
                    <XIcon aria-hidden className="size-4 text-destructive-ink" />
                  )}
                  <span className="truncate">{shown}</span>
                </span>
              ) : null}
            </SelectValue>
          </SelectTrigger>
          <SelectContent position="popper" align="end">
            <SelectGroup>
              <SelectItem value={DELIVERED}>{yes}</SelectItem>
            </SelectGroup>
            <SelectSeparator />
            <SelectGroup>
              <SelectLabel>{no}</SelectLabel>
              {reasons.state === "ready" ? (
                reasonsFor(process, reasons.lists).map((reason) => (
                  <SelectItem key={reason} value={`${REASON}${reason}`}>
                    {translateText(t, reason)}
                  </SelectItem>
                ))
              ) : (
                <SelectItem value="unavailable" disabled>
                  {t(REASONS_UNAVAILABLE[reasons.state])}
                </SelectItem>
              )}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      {mark.more ? (
        /* Opened only by choice, so nothing in it is marked optional. */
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
      ) : (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-3 w-fit text-muted-foreground"
          onClick={() => onMark({ more: true })}
        >
          <PlusIcon aria-hidden />
          {one ? t("processReturns_addCommentOrFile") : t("processReturns_addCommentFileOrDate")}
          <span className="sr-only"> · {process.caseNumber}</span>
        </Button>
      )}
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

/** The footer tally: "6 delivered · 1 executed · 1 not delivered · 2 not yet marked". */
export function useReturnsTally(): (list: CourtProcess[], state: ReturnsState) => string {
  const t = useTranslations();
  return (list, state) => {
    if (list.length < 2) return "";
    /* Each count uses its own word: a summons is delivered, a warrant executed. */
    const count = (executed: boolean, delivered: boolean | undefined) =>
      list.filter(
        (process) =>
          isExecuted(process) === executed && state.marks[process.id].delivered === delivered,
      ).length;
    const open = list.filter((process) => state.marks[process.id].delivered === undefined).length;
    const parts: [MessageKey, number][] = [
      ["processReturns_tallyDelivered", count(false, true)],
      ["processReturns_tallyExecuted", count(true, true)],
      ["processReturns_tallyNotDelivered", count(false, false)],
      ["processReturns_tallyNotExecuted", count(true, false)],
      ["processReturns_tallyOpen", open],
    ];
    return parts
      .filter(([, n]) => n > 0)
      .map(([key, n]) => t(key, { count: n }))
      .join(" · ");
  };
}
