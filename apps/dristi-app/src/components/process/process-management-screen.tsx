"use client";

import * as React from "react";
import {
  ClockIcon,
  FileCheck2Icon,
  PlugZapIcon,
  SearchXIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { PILL_COUNT, PILL_ITEM, PILL_ROW } from "@/components/chrome/pill-plate";
import { useCourt } from "@/components/court/court-provider";
import { CourtFilters } from "@/components/employee/court-filters";
import { QueueAnnouncer } from "@/components/employee/queue-announcer";
import { useCourtRole } from "@/components/employee/use-court-role";
import { useCourtToday } from "@/components/employee/use-court-today";
import { notify } from "@/components/feedback";
import { ProcessConfirmDialog } from "@/components/process/process-confirm-dialog";
import { ProcessDialog, type ProcessDialogStart } from "@/components/process/process-dialog";
import { ProcessEnvelopeTray } from "@/components/process/process-envelope-tray";
import { ProcessFooter } from "@/components/process/process-footer";
import { ProcessTable, type ProcessColumns } from "@/components/process/process-table";
import { useActResult, type ProcessSay } from "@/components/process/use-act-copy";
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
import { cn } from "@/lib/utils";
import {
  actDownloads,
  actFor,
  activeFilterCount,
  defaultPill,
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
  tabCount,
  tabRows,
  visiblePills,
  type ProcessActKind,
  type ProcessFilters,
  type ProcessPillId,
  type ProcessSeat,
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
  const [selected, setSelected] = React.useState<ReadonlySet<string>>(() => new Set());
  const [confirming, setConfirming] = React.useState<Pending>(null);
  const [dialog, setDialog] = React.useState<ProcessDialogStart | null>(null);
  /* What the last Enter did with the envelope in hand: spoken, since a second cover for a
     case already picked changes nothing on screen. */
  const [spoken, setSpoken] = React.useState("");
  const searchRef = React.useRef<HTMLInputElement>(null);
  /* Whether the block is pinned: a zero-height marker above it leaves the view under the
     chrome bar. While pinned, a hairline closes the stack off from the rows scrolling
     under it, which otherwise slide out from nowhere. */
  const stuckRef = React.useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = React.useState(false);
  React.useEffect(() => {
    const marker = stuckRef.current;
    if (!marker) return;
    const observer = new IntersectionObserver(
      ([entry]) => setStuck(!entry.isIntersecting && entry.boundingClientRect.top < 64),
      { rootMargin: "-57px 0px 0px 0px" },
    );
    observer.observe(marker);
    return () => observer.disconnect();
  }, []);
  /* The pinned block's height, so the column headers pin right under it. */
  const headRef = React.useRef<HTMLDivElement>(null);
  const [headHeight, setHeadHeight] = React.useState(0);
  React.useEffect(() => {
    const head = headRef.current;
    if (!head) return;
    const observer = new ResizeObserver(([entry]) =>
      setHeadHeight(Math.round(entry.borderBoxSize[0]?.blockSize ?? head.offsetHeight)),
    );
    observer.observe(head);
    return () => observer.disconnect();
  }, []);
  const actRef = React.useRef<HTMLButtonElement | null>(null);

  const pills = visiblePills(rows, seat, tab, pill);
  const inPill = (process: CourtProcess) => pill === null || pillOf(tab, process) === pill;
  const tabList = tabRows(rows, seat, tab);
  const viewRows = tabList.filter(inPill);
  const shown = sortProcesses(
    viewRows.filter((process) => matchesFilters(process, filters)),
    tab,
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
    setFilters(NO_PROCESS_FILTERS);
  }

  function changeTab(next: ProcessTabId, keepQuery?: string) {
    setTab(next);
    setPill(defaultPill(rows, seat, next));
    resetWork();
    if (keepQuery) setFilters({ ...NO_PROCESS_FILTERS, query: keepQuery });
  }

  function changePill(next: ProcessPillId, keepQuery?: string) {
    setPill(next);
    resetWork();
    if (keepQuery) setFilters({ ...NO_PROCESS_FILTERS, query: keepQuery });
  }

  function toggle(ids: string[], on: boolean) {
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

  /**
   * Run an act over rows and return what it did, for the dialog it was confirmed in to
   * settle into (the product's outcome, never a line in the footer).
   */
  async function run(kind: ProcessActKind, targets: CourtProcess[]): Promise<ProcessSay> {
    const ids = targets.map((process) => process.id);
    try {
      if (kind === "receive") await acts.receiveEnvelopes(ids);
      else if (kind === "sign") await acts.sign(ids);
      else if (kind === "post" || kind === "hand") await acts.markSent(ids);
      else if (kind === "publish") await acts.publish(ids);
      else if (kind === "send" || kind === "resend") {
        const result = await acts.send(ids);
        toggle(ids, false);
        return resultOf.send(result);
      }
      toggle(ids, false);
      return resultOf.done(kind, targets, seat);
    } catch {
      return {
        tone: "error",
        text: t("processScreen_actFailed"),
        also: t("processScreen_actFailedBody"),
      };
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
    /* A quick act where the page stays put: a toast. */
    notify.success(t("processScreen_downloaded", { count: chosen.length }));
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
      {/* The tabs swap the whole list, so they sit on the page above the panel, as on
          pending tasks, and scroll away; only the panel's own toolbar pins. */}
      <div className="flex min-w-0 flex-col gap-6">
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
        <section
          style={{ "--process-head": `${headHeight}px` } as React.CSSProperties}
          data-stuck={stuck || undefined}
          className="group/process flex min-w-0 flex-col gap-6 rounded-xl border border-hairline bg-card p-6 shadow-raised"
        >
          <div ref={stuckRef} aria-hidden className="-mt-6 h-0" />
          {/* The pills, search and Filters pin under the chrome bar as the list scrolls,
            and the column headers pin under them (from xl, where the
            table fits without its own sideways scroll), so a long line keeps its
            context. Opaque, so rows never show through. Not on a phone, where the
            stacked search and Filters would hold half the screen. Its bottom padding is
            there for the pinned state, so the hairline has air under the toolbar; -mb-4
            takes the same amount back from the panel's gap, or the two stack into 40px
            under the toolbar against 16px above it. */}
          <div
            ref={headRef}
            className="z-20 -mx-6 -mt-6 -mb-4 border-b border-transparent md:sticky md:top-14 max-xl:group-data-stuck/process:border-hairline flex flex-col gap-4 rounded-t-xl bg-card px-6 pt-6 pb-4"
          >
            {/* One line: the pills at their full width on the left, the search and Filters
              on the right. Where both do not fit (To send's six pills), the tools
              drop to their own line, still on the right, rather than clipping a pill.
              A tab with no pills starts the line with the search, where the eye starts,
              instead of leaving an empty band before it. */}
            <div className="flex min-w-0 flex-wrap items-end gap-x-4 gap-y-3">
              {pills.length > 1 ? (
                <div className="max-w-full shrink-0 pb-0.5 md:[&_[role=radiogroup]]:w-max md:[&_[role=radiogroup]]:overflow-visible">
                  <ProcessPills
                    tab={tab}
                    pills={pills}
                    chosen={pill}
                    rows={rows}
                    seat={seat}
                    today={today}
                    onChange={(next) => changePill(next)}
                  />
                </div>
              ) : null}
              {/* The search takes the narrower width CourtFilters gives it beside a leading
                control (sm:w-64), so three pills, the search and Filters fit one line
                at a laptop width. */}
              <div
                className={cn(
                  "max-w-full min-w-0 max-sm:w-full sm:shrink-0 sm:[&>div>div>div>:first-child]:w-64",
                  pills.length > 1 && "sm:ml-auto",
                )}
              >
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
                        setFilters((current) => ({
                          ...current,
                          type: value as ProcessFilters["type"],
                        })),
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
                  onClearAll={() =>
                    setFilters((current) => ({ ...NO_PROCESS_FILTERS, query: current.query }))
                  }
                />
              </div>
            </div>
            {/* The pile stays in view while the clerk scrolls for the next envelope:
              it is what the typed numbers collect into. */}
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
          </div>

          <QueueAnnouncer from={1} to={shown.length} total={shown.length} />

          {/* One height for both branches, so narrowing a search does not walk the footer
            up the screen under the clerk. */}
          <div className="flex min-h-96 min-w-0 flex-col xl:[&_[data-slot=table-container]]:overflow-visible">
            {shown.length === 0 ? (
              <ProcessEmpty
                where={
                  pill && pills.length > 1 ? t(PROCESS_PILL_LABEL[pill]) : t(PROCESS_TAB_LABEL[tab])
                }
                emptyText={
                  seatActs(seat) ? t(emptyKey(tab, pill)) : t("processScreen_emptyNoScope")
                }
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
      </div>

      {act !== null && tab !== "all" && viewRows.length > 0 ? (
        <ProcessFooter
          act={act}
          count={chosen.length}
          rowCount={selectedRows}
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
        onConfirm={run}
        onReturnFocus={() => searchRef.current?.focus()}
      />

      <ProcessDialog
        start={dialog}
        rows={rows}
        reasons={reasons}
        seat={seat}
        today={today}
        onClose={() => setDialog(null)}
        onAct={run}
        onRecord={async (entries) => {
          await acts.recordReturns(entries);
          toggle(
            entries.map((entry) => entry.id),
            false,
          );
          const first = rows.find((process) => process.id === entries[0]?.id);
          return resultOf.recorded(entries.length, first?.caseNumber ?? "");
        }}
        /* A toast: downloading is quick and the viewer stays open. */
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
