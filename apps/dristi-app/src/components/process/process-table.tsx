"use client";

import { ClockIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Identifier } from "@/components/chrome/identifier";
import {
  TABLE_CELL,
  TABLE_HEAD,
  TABLE_HEAD_ROW,
  tableBodyClass,
  tableRowClass,
} from "@/components/chrome/table-plate";
import { QueueItemRow } from "@/components/employee/queue-item-row";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { translateText } from "@/i18n/translate-text";
import { formatListingDate } from "@/lib/employee/hearings";
import { rowActivation, rowOpener, rowOpenerClass } from "@/lib/employee/row-activation";
import {
  expiresTonight,
  formatShortDay,
  needsEnvelope,
  noticeKindLabel,
  processChannelLabel,
  processTypeInline,
  processTypeLabel,
  statusWord,
} from "@/lib/process/process";
import type { CourtProcess } from "@/lib/process/types";
import { cn } from "@/lib/utils";

/** The extra column a view carries between Channel and Hearing. */
export type ProcessColumns = "plain" | "steps" | "error" | "sent" | "status";

type TableProps = {
  /** Rows, each one or more processes shown as one (a summons by RPAD and SMS). */
  units: CourtProcess[][];
  columns: ProcessColumns;
  today: string;
  /** Mark rows whose process expires tonight. */
  showExpiry: boolean;
  selectable: boolean;
  /** Offer select-all. Off for envelopes: one is picked only with the paper in hand. */
  selectAll: boolean;
  selected: ReadonlySet<string>;
  canSelect: (process: CourtProcess) => boolean;
  /** What a tick picks, for its accessible name. */
  pickLabel: "envelope" | "process";
  onToggle: (ids: string[], on: boolean) => void;
  onOpen: (unit: CourtProcess[]) => void;
};

/**
 * The process list: a table from `md`, the same rows stacked as items below it.
 *
 * The case name opens the row in the document viewer (or the return form, on Record
 * returns); the checkbox is a separate control, so one tap never means both.
 */
export function ProcessTable(props: TableProps) {
  return (
    <div className="min-w-0">
      <div className="hidden min-w-0 overflow-x-auto md:block">
        <ProcessRowsTable {...props} />
      </div>
      <div className="md:hidden">
        <ProcessItems {...props} />
      </div>
    </div>
  );
}

function useUnitFacts() {
  const t = useTranslations();
  /* A notice's kind sits beside its type: "Notice · Section 223" (`TPL-04`). */
  const typeText = (process: CourtProcess) => {
    const kind = noticeKindLabel(process);
    const type = t(processTypeLabel(process.type));
    return kind ? `${type} · ${t(kind)}` : type;
  };
  return (unit: CourtProcess[]) => {
    const first = unit[0];
    return {
      first,
      ids: unit.map((process) => process.id),
      type: typeText(first),
      inline: t(processTypeInline(first.type)),
      channels: unit.map((process) => t(processChannelLabel(process.channel))).join(", "),
    };
  };
}

function ProcessRowsTable({
  units,
  columns,
  today,
  showExpiry,
  selectable,
  selectAll,
  selected,
  canSelect,
  pickLabel,
  onToggle,
  onOpen,
}: TableProps) {
  const t = useTranslations();
  const facts = useUnitFacts();
  const pickable = units.filter((unit) => unit.every(canSelect));
  const pickedCount = pickable.filter((unit) => unit.every((p) => selected.has(p.id))).length;
  const all = pickable.length > 0 && pickedCount === pickable.length;
  const some = pickedCount > 0 && !all;
  const columnCount =
    5 + (selectable ? 1 : 0) + (columns === "steps" ? 1 : columns === "plain" ? 0 : 1);

  return (
    <Table className="w-full border-separate border-spacing-0 text-body-compact">
      <TableHeader>
        <TableRow className={TABLE_HEAD_ROW}>
          {selectable ? (
            <TableHead className={cn(TABLE_HEAD, "w-12")}>
              {selectAll ? (
                <Checkbox
                  checked={all ? true : some ? "indeterminate" : false}
                  disabled={pickable.length === 0}
                  onCheckedChange={(next) =>
                    onToggle(
                      pickable.flat().map((process) => process.id),
                      next === true,
                    )
                  }
                  aria-label={t("processTable_selectAll")}
                />
              ) : (
                <span className="sr-only">{t("processTable_picked")}</span>
              )}
            </TableHead>
          ) : null}
          <TableHead className={cn(TABLE_HEAD, "min-w-36 whitespace-normal")}>
            {t("processTable_caseName")}
          </TableHead>
          <TableHead className={cn(TABLE_HEAD, "whitespace-nowrap")}>
            {t("processTable_caseNumber")}
          </TableHead>
          <TableHead className={cn(TABLE_HEAD, "min-w-32 whitespace-normal")}>
            {t("processTable_process")}
          </TableHead>
          <TableHead className={cn(TABLE_HEAD, "min-w-24 whitespace-normal")}>
            {t("processTable_channel")}
          </TableHead>
          {columns === "steps" ? (
            <>
              <TableHead className={cn(TABLE_HEAD, "whitespace-nowrap")}>
                {t("processTable_steps")}
              </TableHead>
            </>
          ) : null}
          {columns === "error" ? (
            <TableHead className={cn(TABLE_HEAD, "min-w-40 whitespace-normal")}>
              {t("processTable_error")}
            </TableHead>
          ) : null}
          {columns === "sent" ? (
            <TableHead className={cn(TABLE_HEAD, "whitespace-nowrap")}>
              {t("processTable_sent")}
            </TableHead>
          ) : null}
          {columns === "status" ? (
            <TableHead className={cn(TABLE_HEAD, "min-w-36 whitespace-normal")}>
              {t("processTable_status")}
            </TableHead>
          ) : null}
          <TableHead className={cn(TABLE_HEAD, "whitespace-nowrap")}>
            {t("processTable_hearing")}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className={tableBodyClass({ selectable })}>
        {/* The header is a well; the inert row is the gap under it (table-plate). */}
        <tr aria-hidden="true">
          <td colSpan={columnCount} className="h-2 p-0" />
        </tr>
        {units.map((unit) => {
          const { first, ids, type, inline, channels } = facts(unit);
          const can = unit.every(canSelect);
          const on = unit.every((process) => selected.has(process.id));
          return (
            <TableRow
              key={ids.join(",")}
              data-state={on ? "selected" : undefined}
              {...rowActivation(tableRowClass({ selectable }))}
            >
              {selectable ? (
                <TableCell className={cn(TABLE_CELL, "w-12")}>
                  {can ? (
                    <Checkbox
                      checked={on}
                      onCheckedChange={(next) => onToggle(ids, next === true)}
                      aria-label={
                        pickLabel === "envelope"
                          ? t("processTable_pickEnvelope", {
                              type: inline,
                              caseNumber: first.caseNumber,
                            })
                          : t("processTable_selectProcess", {
                              type: inline,
                              channels,
                              caseNumber: first.caseNumber,
                            })
                      }
                    />
                  ) : null}
                </TableCell>
              ) : null}
              <TableCell className={cn(TABLE_CELL, "min-w-36 font-medium whitespace-normal")}>
                <button
                  type="button"
                  onClick={() => onOpen(unit)}
                  {...rowOpener}
                  className={rowOpenerClass}
                >
                  <span className="sr-only">{t("processTable_openThe", { type: inline })} </span>
                  {first.caseName}
                </button>
              </TableCell>
              <TableCell className={cn(TABLE_CELL, "whitespace-nowrap")}>
                <Identifier value={first.caseNumber} label={t("processTable_caseNumberLabel")} />
              </TableCell>
              <TableCell className={cn(TABLE_CELL, "min-w-32 whitespace-normal")}>
                <span className="flex flex-col">
                  <span>{type}</span>
                  <span className="text-muted-foreground">{first.recipient}</span>
                </span>
              </TableCell>
              <TableCell className={cn(TABLE_CELL, "min-w-24 whitespace-normal")}>
                {channels}
              </TableCell>
              {columns === "steps" ? (
                <>
                  <TableCell className={cn(TABLE_CELL, "whitespace-nowrap")}>
                    <StepsText process={first} />
                  </TableCell>
                </>
              ) : null}
              {columns === "error" ? (
                <TableCell
                  className={cn(TABLE_CELL, "min-w-40 whitespace-normal text-destructive-ink")}
                >
                  {translateText(t, first.sendError?.reason)}
                </TableCell>
              ) : null}
              {columns === "sent" ? (
                <TableCell className={cn(TABLE_CELL, "tabular-nums whitespace-nowrap")}>
                  {first.sentOn ? formatListingDate(first.sentOn) : null}
                </TableCell>
              ) : null}
              {columns === "status" ? (
                <TableCell className={cn(TABLE_CELL, "min-w-36 whitespace-normal")}>
                  <ProcessStatusText process={first} />
                </TableCell>
              ) : null}
              <TableCell className={cn(TABLE_CELL, "whitespace-nowrap")}>
                <HearingText unit={unit} today={today} showExpiry={showExpiry} />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

/**
 * What the process still waits on, envelope then fee, in either order (§10.1): what is
 * due reads in the text colour, what is done steps back; then who takes them.
 */
function StepsText({ process }: { process: CourtProcess }) {
  const t = useTranslations();
  const envelope = !needsEnvelope(process)
    ? { key: "processTable_noEnvelope" as const, due: false }
    : process.envelopeDue
      ? { key: "processTable_envelopeDue" as const, due: true }
      : { key: "processTable_envelopeReceived" as const, due: false };
  const fee = process.feeDue
    ? { key: "processTable_feeNotPaid" as const, due: true }
    : { key: "processTable_feePaid" as const, due: false };
  return (
    <span className="flex flex-col">
      {[envelope, fee].map((step) => (
        <span key={step.key} className={step.due ? "text-foreground" : "text-muted-foreground"}>
          {t(step.key)}
        </span>
      ))}
      {/* Who the clerk tells: the party directed to take steps (process.md §3.1). */}
      <span className="text-muted-foreground">
        {t("processTable_stepsByParty", { party: process.stepsBy })}
      </span>
    </span>
  );
}

/** The status word, and under it its day or reason. Red only for an error or a negative. */
export function ProcessStatusText({ process }: { process: CourtProcess }) {
  const t = useTranslations();
  const word = statusWord(process);
  const detail = word.day ? formatShortDay(word.day) : translateText(t, word.detail);
  return (
    <span className="flex flex-col">
      <span
        className={cn(
          "font-medium",
          word.tone === "error" ? "text-destructive-ink" : "text-foreground",
        )}
      >
        {t(word.label)}
      </span>
      {detail ? (
        <span className={cn("text-muted-foreground", word.day && "tabular-nums")}>{detail}</span>
      ) : null}
    </span>
  );
}

function HearingText({
  unit,
  today,
  showExpiry,
}: {
  unit: CourtProcess[];
  today: string;
  showExpiry: boolean;
}) {
  const t = useTranslations();
  const tonight = showExpiry && unit.some((process) => expiresTonight(process, today));
  return (
    <span className="flex flex-col">
      <span className="tabular-nums">{formatListingDate(unit[0].hearingDate)}</span>
      {tonight ? (
        <span className="flex items-center gap-1 text-warning-ink">
          <ClockIcon aria-hidden className="size-3.5 shrink-0" />
          {t("processTable_expiresTonight")}
        </span>
      ) : null}
    </span>
  );
}

/** Below `md`: the same rows as items, every fact labelled since there is no header. */
function ProcessItems({
  units,
  columns,
  today,
  showExpiry,
  selectable,
  selected,
  canSelect,
  pickLabel,
  onToggle,
  onOpen,
}: TableProps) {
  const t = useTranslations();
  const facts = useUnitFacts();
  return (
    <ul className="flex flex-col gap-3">
      {units.map((unit) => {
        const { first, ids, type, inline, channels } = facts(unit);
        const can = selectable && unit.every(canSelect);
        const on = unit.every((process) => selected.has(process.id));
        return (
          <QueueItemRow key={ids.join(",")} className="flex gap-3">
            {selectable ? (
              <span className="pt-0.5">
                {can ? (
                  <Checkbox
                    checked={on}
                    onCheckedChange={(next) => onToggle(ids, next === true)}
                    aria-label={
                      pickLabel === "envelope"
                        ? t("processTable_pickEnvelope", {
                            type: inline,
                            caseNumber: first.caseNumber,
                          })
                        : t("processTable_selectProcess", {
                            type: inline,
                            channels,
                            caseNumber: first.caseNumber,
                          })
                    }
                  />
                ) : null}
              </span>
            ) : null}
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <button
                type="button"
                onClick={() => onOpen(unit)}
                {...rowOpener}
                className={rowOpenerClass}
              >
                <span className="sr-only">{t("processTable_openThe", { type: inline })} </span>
                {first.caseName}
              </button>
              <p className="text-body-compact">
                {type} · {channels}
              </p>
              <p className="text-body-compact text-muted-foreground">{first.recipient}</p>
              {columns === "status" ? (
                <div className="text-body-compact">
                  <ProcessStatusText process={first} />
                </div>
              ) : null}
              {columns === "error" ? (
                <p className="text-body-compact text-destructive-ink">
                  {translateText(t, first.sendError?.reason)}
                </p>
              ) : null}
              {columns === "steps" ? (
                <div className="text-body-compact">
                  <StepsText process={first} />
                </div>
              ) : null}
              <div className="flex flex-wrap items-baseline gap-x-2 text-body-compact text-muted-foreground">
                <Identifier value={first.caseNumber} label={t("processTable_caseNumberLabel")} />
                <span aria-hidden>·</span>
                <span>
                  {t("processTable_hearing")}{" "}
                  <HearingInline unit={unit} today={today} showExpiry={showExpiry} />
                </span>
              </div>
            </div>
          </QueueItemRow>
        );
      })}
    </ul>
  );
}

function HearingInline({
  unit,
  today,
  showExpiry,
}: {
  unit: CourtProcess[];
  today: string;
  showExpiry: boolean;
}) {
  const t = useTranslations();
  const tonight = showExpiry && unit.some((process) => expiresTonight(process, today));
  return (
    <>
      <span className="tabular-nums">{formatListingDate(unit[0].hearingDate)}</span>
      {tonight ? (
        <span className="ml-2 inline-flex items-center gap-1 text-warning-ink">
          <ClockIcon aria-hidden className="size-3.5 shrink-0" />
          {t("processTable_expiresTonight")}
        </span>
      ) : null}
    </>
  );
}
