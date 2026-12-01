"use client";

import * as React from "react";
import {
  ClockIcon,
  FileCheck2Icon,
  ListChecksIcon,
  PlugZapIcon,
  SearchXIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { PILL_COUNT, PILL_ITEM, PILL_ROW } from "@/components/chrome/pill-plate";
import { useCourt } from "@/components/court/court-provider";
import { CourtFilters, CourtSortSelect } from "@/components/employee/court-filters";
import { QueueAnnouncer } from "@/components/employee/queue-announcer";
import { useCourtRole } from "@/components/employee/use-court-role";
import { useCourtToday } from "@/components/employee/use-court-today";
import { notify } from "@/components/feedback";
import { ProcessConfirmDialog } from "@/components/process/process-confirm-dialog";
import { ProcessDialog, type ProcessDialogStart } from "@/components/process/process-dialog";
import { ProcessEnvelopeTray } from "@/components/process/process-envelope-tray";
import { ProcessFooter, type ProcessSay } from "@/components/process/process-footer";
import { ProcessTable, type ProcessColumns } from "@/components/process/process-table";
import { useActResult } from "@/components/process/use-act-copy";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { downloadProcesses } from "@/lib/process/document";
import {
  actDownloads,
  actFor,
  activeFilterCount,
  defaultPill,
  defaultSort,
  envelopeCaseFor,
  expiresTonight,
  isSelectable,
  matchesFilters,
  NO_PROCESS_FILTERS,
  pileCases,
  pillOf,
  pillRows,
  PROCESS_CHANNELS,
  PROCESS_PILL_LABEL,
  PROCESS_SORT_LABEL,
  PROCESS_TAB_LABEL,
  PROCESS_TYPES,
  processesElsewhere,
  processSeatFor,
  PROCESS_STATUS_FILTERS,
  seatActs,
  type ProcessStatusFilter,
  processTypeInline,
  signGroups,
  sortProcesses,
  sortsFor,
  tabCount,
  tabRows,
  visiblePills,
  type ProcessActKind,
  type ProcessFilters,
  type ProcessPillId,
  type ProcessSeat,
  type ProcessSort,
  type ProcessTabId,
} from "@/lib/process/process";
import type { CourtProcess } from "@/lib/process/types";
import {
  useProcesses,
  type ProcessActs,
  type ProcessLoad,
  type ReturnReasonsLoad,
} from "@/lib/process/use-processes";

/**
 * Process management — every summons, notice, warrant, proclamation and attachment this
 * court has issued, from the envelope it waits on to the return the court records.
 *
 * Iteration 6 of the process-management concepts (owner, 26 Nov): the Pending orders
 * layout — title, one row of tabs inside one panel, a table, a sticky footer — with pills
 * inside To sign and To send so each pill has one act. The rules live in
 * `lib/process/process.ts`; this screen reads the line through `useProcesses()`.
 */
export function ProcessManagementScreen() {
  const t = useTranslations();
  const role = useCourtRole();
  const { court } = useCourt();
  const today = useCourtToday();
  const { rows, load, reload, reasons, acts } = useProcesses();
  const seat = processSeatFor(role, court);

  /* Expiring tonight, among what this seat still has to get out of the building. */
  const tonight =
    load.state === "ready"
      ? rows.filter(
          (process) =>
            expiresTonight(process, today) &&
            seat.tabs.some((tab) => tab !== "all" && tabRows([process], seat, tab).length > 0),
        ).length
      : 0;

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-8 p-6 md:p-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-title text-balance font-semibold">
          {t("processScreen_processManagement")}
        </h1>
        {tonight > 0 ? (
          <p className="flex items-center gap-2 text-body text-warning-ink tabular-nums">
            <ClockIcon aria-hidden className="size-4 shrink-0" />
            {t("processScreen_expireTonight", { count: tonight })}
          </p>
        ) : null}
      </header>

      {load.state === "ready" ? (
        /* Keyed on the seat and court: a different person at the screen starts again
           from their own tabs, pill and selection. */
        <ProcessLine
          key={`${role}-${court}`}
          rows={rows}
          reasons={reasons}
          seat={seat}
          acts={acts}
          today={today}
        />
      ) : (
        <ProcessLoadState load={load} onRetry={reload} />
      )}
    </div>
  );
}

function ProcessLoadState({ load, onRetry }: { load: ProcessLoad; onRetry: () => void }) {
  const t = useTranslations();
  if (load.state === "loading") {
    return (
      <section
        aria-busy="true"
        aria-label={t("processScreen_loading")}
        className="flex min-w-0 flex-col gap-6 rounded-xl border border-hairline bg-card p-6 shadow-raised"
      >
        <Skeleton className="h-10 w-full max-w-md" />
        <Skeleton className="h-10 w-full" />
        {[0, 1, 2, 3, 4].map((row) => (
          <Skeleton key={row} className="h-12 w-full" />
        ))}
      </section>
    );
  }
  const notConnected = load.state === "not-connected";
  return (
    <section className="flex min-w-0 flex-col rounded-xl border border-hairline bg-card p-6 shadow-raised">
      <Empty className="border-0 p-0">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            {notConnected ? <PlugZapIcon aria-hidden /> : <TriangleAlertIcon aria-hidden />}
          </EmptyMedia>
          <EmptyTitle className="text-title-s font-semibold">
            {notConnected
              ? t("processScreen_notConnectedTitle")
              : t("processScreen_loadFailedTitle")}
          </EmptyTitle>
          <EmptyDescription className="text-body">
            {notConnected
              ? t("processScreen_notConnectedDescription")
              : t("processScreen_loadFailedDescription")}
          </EmptyDescription>
        </EmptyHeader>
        {/* "Not connected yet" is a fact, not a failure: nothing to retry. */}
        {notConnected ? null : (
          <EmptyContent>
            <Button variant="outline" onClick={onRetry}>
              {t("processScreen_tryAgain")}
            </Button>
          </EmptyContent>
        )}
      </Empty>
    </section>
  );
}

/** The act waiting on its confirmation, and the rows it will take. */
type Pending = { kind: ProcessActKind; rows: CourtProcess[] } | null;

function ProcessLine({
  rows,
  reasons,
  seat,
  acts,
  today,
}: {
  rows: CourtProcess[];
  reasons: ReturnReasonsLoad;
  seat: ProcessSeat;
  acts: ProcessActs;
  today: string;
}) {
  const t = useTranslations();
  const resultOf = useActResult();
  const [tab, setTab] = React.useState<ProcessTabId>(seat.tabs[0]);
  const [chosenPill, setPill] = React.useState<ProcessPillId | null>(() =>
    defaultPill(rows, seat, seat.tabs[0]),
  );
  /* Envelope due exists only while an envelope is due: once the last one is in, the clerk
     lands on Ready to sign, where those processes went. */
  const pill =
    tab === "to-sign" &&
    chosenPill === "envelope" &&
    pillRows(rows, seat, tab, "envelope").length === 0
      ? "ready"
      : chosenPill;
  const [filters, setFilters] = React.useState<ProcessFilters>(NO_PROCESS_FILTERS);
  const [sort, setSort] = React.useState<ProcessSort>(defaultSort(seat.tabs[0]));
  const [selected, setSelected] = React.useState<ReadonlySet<string>>(() => new Set());
  const [say, setSay] = React.useState<ProcessSay | null>(null);
  const [confirming, setConfirming] = React.useState<Pending>(null);
  const [dialog, setDialog] = React.useState<ProcessDialogStart | null>(null);
  /* What the last Enter did with the envelope in hand: spoken, since a second cover for a
     case already picked changes nothing on screen. */
  const [spoken, setSpoken] = React.useState("");
  const searchRef = React.useRef<HTMLInputElement>(null);
  const actRef = React.useRef<HTMLButtonElement | null>(null);

  const pills = visiblePills(rows, seat, tab, pill);
  const inPill = (process: CourtProcess) => pill === null || pillOf(tab, process) === pill;
  const tabList = tabRows(rows, seat, tab);
  const viewRows = tabList.filter(inPill);
  const shown = sortProcesses(
    viewRows.filter((process) => matchesFilters(process, filters)),
    sort,
  );
  const units = tab === "to-sign" ? signGroups(shown) : shown.map((process) => [process]);
  const chosen = viewRows.filter((process) => selected.has(process.id));
  /* Rows ticked, against the whole pill rather than what a search shows. */
  const selectedRows = (
    tab === "to-sign" ? signGroups(viewRows) : viewRows.map((process) => [process])
  ).filter((unit) => unit.some((process) => selected.has(process.id))).length;
  const act = actFor(tab, pill);
  const envelopePile = tab === "to-sign" && pill === "envelope";
  const filtered = filters.query.trim() !== "" || activeFilterCount(filters) > 0;

  function resetWork() {
    setSelected(new Set());
    setSay(null);
    setFilters(NO_PROCESS_FILTERS);
  }

  function changeTab(next: ProcessTabId, keepQuery?: string) {
    setTab(next);
    setPill(defaultPill(rows, seat, next));
    setSort(defaultSort(next));
    resetWork();
    if (keepQuery) setFilters({ ...NO_PROCESS_FILTERS, query: keepQuery });
  }

  function changePill(next: ProcessPillId, keepQuery?: string) {
    setPill(next);
    resetWork();
    if (keepQuery) setFilters({ ...NO_PROCESS_FILTERS, query: keepQuery });
  }

  function toggle(ids: string[], on: boolean) {
    setSay(null);
    setSelected((current) => {
      const next = new Set(current);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }

  /** Enter in the search, on Envelope due: put this envelope on the pile. */
  function pickEnvelope() {
    const typed = filters.query;
    const due = pillRows(rows, seat, "to-sign", "envelope");
    const caseNumber = envelopeCaseFor(due, typed);
    if (!caseNumber) {
      if (typed.trim() && !due.some((process) => matchesFilters(process, filters))) {
        setSpoken(t("processScreen_noEnvelopeDueFor", { caseNumber: typed.trim() }));
      }
      return;
    }
    const covers = due.filter(
      (process) => process.caseNumber === caseNumber && process.envelopeDue,
    );
    const already = covers.every((process) => selected.has(process.id));
    toggle(
      covers.map((process) => process.id),
      true,
    );
    setFilters((current) => ({ ...current, query: "" }));
    setSpoken(
      already
        ? t("processScreen_envelopeAlreadyPicked", { caseNumber })
        : t("processScreen_envelopePicked", { caseNumber, count: covers.length }),
    );
  }

  const footerShown = act !== null && tab !== "all";

  /**
   * Say what an act did: in the footer where this pill has one, otherwise as a toast, so
   * an act taken from the viewer on All, Fee due or Expired is not done in silence.
   */
  function tell(next: ProcessSay) {
    if (footerShown) {
      setSay(next);
      return;
    }
    const options = next.also ? { description: next.also } : undefined;
    if (next.tone === "success") notify.success(next.text, options);
    else if (next.tone === "error") notify.error(next.text, options);
    else notify.neutral(next.text, { ...options, icon: ListChecksIcon });
  }

  /** Run an act over rows, and say what it did. */
  async function run(kind: ProcessActKind, targets: CourtProcess[]) {
    const ids = targets.map((process) => process.id);
    try {
      if (kind === "receive") await acts.receiveEnvelopes(ids);
      else if (kind === "sign") await acts.sign(ids);
      else if (kind === "post" || kind === "hand") await acts.markSent(ids);
      else if (kind === "publish") await acts.publish(ids);
      else if (kind === "send" || kind === "resend") {
        const result = await acts.send(ids);
        toggle(ids, false);
        tell(resultOf.send(result));
        return;
      }
      toggle(ids, false);
      tell(resultOf.done(kind, targets, seat));
    } catch {
      tell({ tone: "error", text: t("processScreen_actFailed") });
    }
  }

  function onFooterAct(button: HTMLButtonElement) {
    if (!act || chosen.length === 0) return;
    actRef.current = button;
    if (act === "record") {
      setDialog({ mode: "returns", ids: chosen.map((process) => process.id) });
      return;
    }
    setConfirming({ kind: act, rows: chosen });
  }

  function onDownload() {
    downloadProcesses(chosen);
    setSay({ tone: "success", text: t("processScreen_downloaded", { count: chosen.length }) });
  }

  function open(unit: CourtProcess[]) {
    const first = unit[0];
    if (tab === "returns") {
      setDialog({ mode: "returns", ids: [first.id] });
      return;
    }
    setDialog({ mode: "view", ids: unit.map((process) => process.id), current: first.id });
  }

  const columns: ProcessColumns =
    tab === "returns"
      ? "sent"
      : tab === "all"
        ? "status"
        : tab === "to-sign" && pill !== "ready"
          ? "steps"
          : tab === "to-send" && pill === "errored"
            ? "error"
            : "plain";

  const elsewhere =
    shown.length === 0 && filters.query.trim()
      ? processesElsewhere(rows, seat, tab, pill, filters.query)
      : [];

  const typeOptions = [...new Set(viewRows.map((process) => process.type))];
  const channelOptions = [...new Set(viewRows.map((process) => process.channel))];

  return (
    <>
      <section className="flex min-w-0 flex-col gap-6 rounded-xl border border-hairline bg-card p-6 shadow-raised">
        <Tabs value={tab} onValueChange={(value) => changeTab(value as ProcessTabId)}>
          {/* On a phone the four tabs need about 390px and get under 280, so they share
              the width evenly, the count under each label, and none is cut off. */}
          <div className="border-b border-hairline">
            <TabsList
              variant="line"
              aria-label={t("processScreen_whichProcessesToShow")}
              style={{ gridTemplateColumns: `repeat(${seat.tabs.length}, minmax(0, 1fr))` }}
              className="h-10 w-max min-w-full justify-start rounded-none max-md:grid max-md:h-auto max-md:w-full"
            >
              {seat.tabs.map((id) => {
                const count = tabCount(rows, seat, id);
                return (
                  <TabsTrigger
                    key={id}
                    value={id}
                    className="h-10 flex-none gap-2 text-body-compact max-md:h-auto max-md:min-h-12 max-md:flex-col max-md:gap-0.5 max-md:px-1! max-md:py-2 max-md:text-center max-md:whitespace-normal"
                  >
                    {t(PROCESS_TAB_LABEL[id])}
                    {count === null ? null : (
                      <span className="font-normal tabular-nums">{count}</span>
                    )}
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </div>
        </Tabs>

        <div className="flex min-w-0 flex-col gap-4">
          {pills.length > 1 ? (
            <ProcessPills
              tab={tab}
              pills={pills}
              chosen={pill}
              rows={rows}
              seat={seat}
              today={today}
              onChange={(next) => changePill(next)}
            />
          ) : null}
          <CourtFilters
            search={{
              label: t("processScreen_search"),
              value: filters.query,
              onChange: (query) => setFilters((current) => ({ ...current, query })),
              placeholder: envelopePile
                ? t("processScreen_caseNumberThenEnter")
                : t("processScreen_caseNameOrNumber"),
              onSubmit: envelopePile ? pickEnvelope : undefined,
            }}
            searchRef={searchRef}
            fields={[
              {
                id: "process-type",
                label: t("processScreen_processType"),
                value: filters.type,
                all: "all",
                allLabel: t("processScreen_allProcessTypes"),
                options: PROCESS_TYPES.filter((type) => typeOptions.includes(type.id)).map(
                  (type) => ({ value: type.id, label: t(type.label) }),
                ),
                onApply: (value) =>
                  setFilters((current) => ({ ...current, type: value as ProcessFilters["type"] })),
              },
              {
                id: "process-channel",
                label: t("processScreen_channel"),
                value: filters.channel,
                all: "all",
                allLabel: t("processScreen_allChannels"),
                options: PROCESS_CHANNELS.filter((channel) =>
                  channelOptions.includes(channel.id),
                ).map((channel) => ({ value: channel.id, label: t(channel.label) })),
                onApply: (value) =>
                  setFilters((current) => ({
                    ...current,
                    channel: value as ProcessFilters["channel"],
                  })),
              },
              ...(tab === "all"
                ? [
                    {
                      id: "process-status",
                      label: t("processScreen_status"),
                      value: filters.status,
                      all: "all",
                      allLabel: t("processScreen_allStatuses"),
                      options: PROCESS_STATUS_FILTERS.map((status) => ({
                        value: status,
                        label: t(STATUS_FILTER_LABEL[status]),
                      })),
                      onApply: (value: string) =>
                        setFilters((current) => ({
                          ...current,
                          status: value as ProcessFilters["status"],
                        })),
                    },
                  ]
                : []),
            ]}
            trailing={
              <CourtSortSelect
                id="process-sort"
                value={sort}
                options={sortsFor(tab).map((id) => ({ id, label: t(PROCESS_SORT_LABEL[id]) }))}
                onChange={setSort}
              />
            }
            onClearAll={() =>
              setFilters((current) => ({ ...NO_PROCESS_FILTERS, query: current.query }))
            }
          />
        </div>

        {envelopePile ? (
          <ProcessEnvelopeTray
            cases={pileCases(rows, selected)}
            onRemove={(caseNumber) => {
              const ids = viewRows
                .filter((process) => process.caseNumber === caseNumber)
                .map((process) => process.id);
              toggle(ids, false);
              setSpoken(t("processScreen_envelopeTakenOut", { caseNumber }));
            }}
            onClear={() => {
              setSelected(new Set());
              setSpoken(t("processScreen_selectionCleared"));
              searchRef.current?.focus();
            }}
          />
        ) : null}

        <QueueAnnouncer from={1} to={shown.length} total={shown.length} />

        {/* One height for both branches, so narrowing a search does not walk the footer
            up the screen under the clerk. */}
        <div className="flex min-h-96 min-w-0 flex-col">
          {shown.length === 0 ? (
            <ProcessEmpty
              where={
                pill && pills.length > 1 ? t(PROCESS_PILL_LABEL[pill]) : t(PROCESS_TAB_LABEL[tab])
              }
              emptyText={seatActs(seat) ? t(emptyKey(tab, pill)) : t("processScreen_emptyNoScope")}
              filtered={filtered}
              elsewhere={elsewhere.map((entry) => ({
                key: entry.kind === "pill" ? `pill-${entry.pill}` : `tab-${entry.tab}`,
                label: t("processScreen_countIn", {
                  count: entry.count,
                  where:
                    entry.kind === "pill"
                      ? t(PROCESS_PILL_LABEL[entry.pill])
                      : t(PROCESS_TAB_LABEL[entry.tab]),
                }),
                go: () =>
                  entry.kind === "pill"
                    ? changePill(entry.pill, filters.query)
                    : changeTab(entry.tab, filters.query),
              }))}
              hasQuery={filters.query.trim() !== ""}
              onClearSearch={() => {
                setFilters((current) => ({ ...current, query: "" }));
                searchRef.current?.focus();
              }}
              onClearFilters={() =>
                setFilters((current) => ({ ...NO_PROCESS_FILTERS, query: current.query }))
              }
            />
          ) : (
            <ProcessTable
              units={units}
              columns={columns}
              today={today}
              showExpiry={tab === "to-sign" || tab === "to-send"}
              selectable={act !== null && tab !== "all"}
              selectAll={!envelopePile}
              selected={selected}
              canSelect={(process) => isSelectable(seat, tab, process)}
              pickLabel={envelopePile ? "envelope" : "process"}
              onToggle={toggle}
              onOpen={open}
            />
          )}
        </div>
      </section>

      {act !== null && tab !== "all" && (viewRows.length > 0 || say) ? (
        <ProcessFooter
          act={act}
          count={chosen.length}
          rowCount={selectedRows}
          empty={viewRows.length === 0}
          say={say}
          download={actDownloads(act)}
          onAct={onFooterAct}
          onDownload={onDownload}
        />
      ) : null}

      <ProcessConfirmDialog
        pending={confirming}
        seat={seat}
        triggerRef={actRef}
        onClose={() => setConfirming(null)}
        onConfirm={(kind, targets) => {
          setConfirming(null);
          void run(kind, targets);
        }}
        onReturnFocus={() => searchRef.current?.focus()}
      />

      <ProcessDialog
        start={dialog}
        rows={rows}
        reasons={reasons}
        seat={seat}
        today={today}
        onClose={() => setDialog(null)}
        onAct={(kind, targets) => void run(kind, targets)}
        onRecord={async (entries) => {
          await acts.recordReturns(entries);
          toggle(
            entries.map((entry) => entry.id),
            false,
          );
          const first = rows.find((process) => process.id === entries[0]?.id);
          tell(resultOf.recorded(entries.length, first?.caseNumber ?? ""));
        }}
        /* A toast, not the footer: the viewer stays open over the footer. */
        onDownloaded={(process) =>
          notify.success(
            t("processScreen_downloadedOne", {
              type: t(processTypeInline(process.type)),
              caseNumber: process.caseNumber,
            }),
          )
        }
        onReturnFocus={() => searchRef.current?.focus()}
      />

      <p aria-live="polite" className="sr-only">
        {spoken}
      </p>
    </>
  );
}

const STATUS_FILTER_LABEL = {
  waiting: "process_statusWaiting",
  "to-sign": "process_statusToSign",
  signed: "process_statusSigned",
  errored: "process_statusErrored",
  sent: "process_statusSent",
  delivered: "process_statusDeliveredOrExecuted",
  "not-delivered": "process_statusNotDeliveredOrExecuted",
  expired: "process_statusExpired",
} as const satisfies Record<ProcessStatusFilter, string>;

function emptyKey(tab: ProcessTabId, pill: ProcessPillId | null) {
  if (pill) return PILL_EMPTY[pill];
  return TAB_EMPTY[tab];
}

const PILL_EMPTY = {
  envelope: "processScreen_emptyEnvelope",
  fee: "processScreen_emptyFee",
  ready: "processScreen_emptyReady",
  post: "processScreen_emptyPost",
  hand: "processScreen_emptyHand",
  publish: "processScreen_emptyPublish",
  send: "processScreen_emptySend",
  errored: "processScreen_emptyErrored",
  expired: "processScreen_emptyExpired",
} as const satisfies Record<ProcessPillId, string>;

const TAB_EMPTY = {
  "to-sign": "processScreen_emptyReady",
  "to-send": "processScreen_emptySend",
  returns: "processScreen_emptyReturns",
  all: "processScreen_emptyAll",
} as const satisfies Record<ProcessTabId, string>;

/**
 * The tab's kinds of work, one at a time — the pending-tasks pill row
 * (`chrome/pill-plate.ts`). A clock on a pill means something in it expires tonight.
 */
function ProcessPills({
  tab,
  pills,
  chosen,
  rows,
  seat,
  today,
  onChange,
}: {
  tab: ProcessTabId;
  pills: ProcessPillId[];
  chosen: ProcessPillId | null;
  rows: CourtProcess[];
  seat: ProcessSeat;
  today: string;
  onChange: (pill: ProcessPillId) => void;
}) {
  const t = useTranslations();
  return (
    <ToggleGroup
      type="single"
      size="lg"
      variant="ghost"
      value={chosen ?? ""}
      onValueChange={(next) => {
        if (next) onChange(next as ProcessPillId);
      }}
      aria-label={
        tab === "to-sign" ? t("processScreen_pillsToSign") : t("processScreen_pillsToSend")
      }
      className={PILL_ROW}
    >
      {pills.map((id) => {
        const inPill = pillRows(rows, seat, tab, id);
        const count = inPill.length;
        const tonight = inPill.filter((process) => expiresTonight(process, today)).length;
        const label = t(PROCESS_PILL_LABEL[id]);
        return (
          <ToggleGroupItem
            key={id}
            value={id}
            aria-label={
              tonight > 0
                ? t("processScreen_pillCountTonight", { label, count, tonight })
                : t("processScreen_pillCount", { label, count })
            }
            className={PILL_ITEM}
          >
            <span>{label}</span>
            <span aria-hidden className={PILL_COUNT}>
              {count}
            </span>
            {tonight > 0 ? <ClockIcon aria-hidden className="size-4 text-warning-ink" /> : null}
          </ToggleGroupItem>
        );
      })}
    </ToggleGroup>
  );
}

function ProcessEmpty({
  where,
  emptyText,
  filtered,
  hasQuery,
  elsewhere,
  onClearSearch,
  onClearFilters,
}: {
  where: string;
  emptyText: string;
  filtered: boolean;
  hasQuery: boolean;
  elsewhere: { key: string; label: string; go: () => void }[];
  onClearSearch: () => void;
  onClearFilters: () => void;
}) {
  const t = useTranslations();
  return (
    <Empty className="border-0 p-0">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          {filtered ? <SearchXIcon aria-hidden /> : <FileCheck2Icon aria-hidden />}
        </EmptyMedia>
        <EmptyTitle className="text-title-s font-semibold">
          {filtered ? t("processScreen_noMatchIn", { where }) : emptyText}
        </EmptyTitle>
        {filtered && elsewhere.length > 0 ? (
          <EmptyDescription className="text-body">
            {t("processScreen_foundElsewhere")}
          </EmptyDescription>
        ) : null}
      </EmptyHeader>
      {filtered ? (
        <EmptyContent>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {elsewhere.map((entry) => (
              <Button key={entry.key} variant="outline" onClick={entry.go}>
                <span className="tabular-nums">{entry.label}</span>
              </Button>
            ))}
            {hasQuery ? (
              <Button variant="ghost" onClick={onClearSearch}>
                {t("processScreen_clearSearch")}
              </Button>
            ) : (
              <Button variant="ghost" onClick={onClearFilters}>
                {t("processScreen_clearFilters")}
              </Button>
            )}
          </div>
        </EmptyContent>
      ) : null}
    </Empty>
  );
}
