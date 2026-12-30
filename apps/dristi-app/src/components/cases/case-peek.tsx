"use client";

import type { ReactNode } from "react";
import { Fragment, useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDownIcon, ChevronRightIcon, FolderOpenIcon } from "lucide-react";

import { REGISTER_CARDS_QUERY } from "@/components/cases/register-layout";
import { SIDE_PANEL_INSET, SidePanel, SidePanelRegion } from "@/components/ui/side-panel";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DescriptionDetails,
  DescriptionList,
  DescriptionRow,
  DescriptionTerm,
} from "@/components/ui/description-list";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemSeparator,
  ItemTitle,
} from "@/components/ui/item";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Timeline, TimelineItem } from "@/components/ui/timeline";
import { TaskKindIcon } from "@/components/tasks/task-kind-icon";
import {
  formatChequeAmount,
  formatDueStatus,
  formatWeekdayDate,
  isSameDay,
  peekExtras,
  dayStamp,
  peekHistory,
  type CaseTask,
} from "@/lib/cases/peek";
import { hearingRecords } from "@/lib/cases/hearing-record";
import { useSettledCaseTasks } from "@/lib/cases/settled-tasks";
import { isViewer, viewerSides } from "@/lib/cases/viewer";
import { caseDetailHref, caseSectionHref } from "@/lib/cases/sections";
import {
  formatCaseDate,
  outcomeLabel,
  partiesLabel,
  stageLabel,
  counselFor,
  type CaseRecord,
  type CounselSide,
} from "@/lib/cases/types";
import { useMediaQuery } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";
import { BotdText } from "@/components/cases/botd-text";

import { AccessCodeLabel, AccessCodeValue, useVisibleAccessCode } from "./access-code-value";
import { CaseAdvocates } from "./case-advocates";
import { CASE_PEEK_ID, useCasePeek } from "./use-case-peek";
import { useCaseTaskAct } from "./use-case-task-act";
import { useCaseTypeLabel } from "./use-case-type-label";
import { Identifier } from "@/components/chrome/identifier";
import { useProfile } from "@/components/shell/profile";
import { useCourtText } from "@/components/court/court-provider";
import { useTranslations } from "next-intl";
import { translateText } from "@/i18n/translate-text";

/**
 * Card that owns peek state in the tree, for surfaces where nothing makes room for the
 * panel: it docks over the page (advocate home, the case folders).
 * The cases landing and the Raise application chooser use `CasePeekPushRegion`.
 */
export function CasePeekSurface({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      {children}
      <CasePeek />
    </div>
  );
}

/**
 * Wraps the whole cases column. Only the light chrome given `SIDE_PANEL_PUSH` steps
 * aside; the wide table keeps its width and the panel slides over its right edge.
 *
 * Why: pushing the column with one margin meant the content-sized table re-measured
 * every cell on every frame of the 300ms animation, the choppiness the owner felt
 * (Sept 11). Nothing animates layout on the hot path, so the motion is smooth.
 */
export function CasePeekPushRegion({
  children,
  className,
  pushWhen = "(min-width: 640px)",
  pushNow,
}: {
  children: ReactNode;
  className?: string;
  /** Decides it outright where a media query cannot say: the Cases page pushes only
   *  while its table shows, which also weighs the list's own width. */
  pushNow?: boolean;
  /** Where the docked panel makes room for itself. Elsewhere it lies over the
   *  page and nothing behind it moves. Defaults to `sm`, the panel's own width rule. */
  pushWhen?: string;
}) {
  const { record, closing } = useCasePeek();
  // Make room only while the panel is actually there. As soon as a close is asked for,
  // `closing` flips and the chrome eases back in step with the panel sliding out.
  const mediaPushes = useMediaQuery(pushWhen);
  const pushes = pushNow ?? mediaPushes;
  return (
    <>
      <SidePanelRegion
        open={pushes && Boolean(record) && !closing}
        push="marked"
        className={className}
      >
        {children}
      </SidePanelRegion>
      <CasePeek />
    </>
  );
}

/**
 * The design system's side panel: docked at the right edge, or a bottom drawer wherever
 * the list is cards (a phone, or a tablet held upright: owner, Sept 21). Not a Sheet:
 * no scrim and no focus trap, so another case number stays the switcher.
 */
export function CasePeek() {
  const isMobile = useMediaQuery(REGISTER_CARDS_QUERY);
  const { record, now, hideLongPendingFlag, closing, close } = useCasePeek();
  // The provider drops the record one exit after a close; keep showing the last one
  // so the panel slides out with its content rather than empty.
  const [last, setLast] = useState(record);
  if (record && record !== last) setLast(record);
  const shown = record ?? last;
  // Each case opens on Overview. Controlled, not keyed: a key would remount the panel
  // and replay its slide-in every time another case is peeked.
  const [tab, setTab] = useState("overview");
  const [tabFor, setTabFor] = useState(shown?.id);
  if (shown?.id !== tabFor) {
    setTabFor(shown?.id);
    setTab("overview");
  }
  const onOpenChange = useCallback(
    (open: boolean) => {
      if (!open) close();
    },
    [close],
  );

  if (!shown) return null;

  return (
    // The tab row is pinned in the panel's header and the tab panels sit in its body,
    // so the Tabs root wraps the panel; `contents` keeps it out of the page's layout.
    <Tabs value={tab} onValueChange={setTab} className="contents">
      <CasePeekPanel
        record={shown}
        open={Boolean(record) && !closing}
        onOpenChange={onOpenChange}
        now={now}
        hideLongPendingFlag={hideLongPendingFlag}
        mobileDrawer={isMobile}
      />
    </Tabs>
  );
}

function CasePeekPanel({
  record,
  open,
  onOpenChange,
  now,
  hideLongPendingFlag,
  mobileDrawer,
}: {
  record: CaseRecord;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  now: number;
  hideLongPendingFlag: boolean;
  mobileDrawer: boolean;
}) {
  const t = useTranslations();
  const courtText = useCourtText();
  const extras = peekExtras(record.id);
  const stage = record.disposal ? outcomeLabel(record.disposal.outcome) : stageLabel(record.stage);

  return (
    <SidePanel
      id={CASE_PEEK_ID}
      open={open}
      onOpenChange={onOpenChange}
      drawerWhen={REGISTER_CARDS_QUERY}
      // A thumb's reach on the drawer: its outline actions stand 40px tall.
      className={mobileDrawer ? "[&_[data-slot=button]]:min-h-10" : undefined}
      // No eyebrow: the panel is plainly a case, and "Case peek" only named the
      // mechanism (owner, Sept 11).
      title={partiesLabel(record)}
      subtitle={
        <>
          {/* The main number only (design critique, Dec 24): two numbers side by side read
              as the same fact twice. The other number stays in the case page's number
              history. */}
          <p className="text-body-compact text-muted-foreground">
            <Identifier value={record.caseNumber} label={t("casePeek_caseNumber")} />
          </p>
          {/* A step of air and a step of weight, so the court reads as its
              own fact and not as a second number (owner, Sept 18). */}
          <p className="mt-1.5 text-body-compact font-medium text-foreground">
            {courtText(record.court)}
          </p>
        </>
      }
      header={
        <>
          <div className={cn(SIDE_PANEL_INSET, "flex flex-col gap-4 pb-4")}>
            <Button className="w-fit" asChild>
              <Link
                href={caseDetailHref(record.id, hideLongPendingFlag ? "long-pending" : undefined)}
              >
                <FolderOpenIcon data-icon="inline-start" aria-hidden />
                {t("casePeek_openCaseFile")}
              </Link>
            </Button>
          </div>
          {/* The row's bottom edge is the tab mark's line, so the divider sits on it.
              Compact type: these are section tabs in a dense inspector, not page
              headings (owner, Sept 11). */}
          <div className={cn("border-b border-hairline", SIDE_PANEL_INSET)}>
            <TabsList
              variant="line"
              aria-label={t("casePeek_casePeekSections")}
              className="h-10 w-full justify-start rounded-none"
            >
              <TabsTrigger value="overview" className="h-full flex-none px-3 text-body-compact">
                {t("casePeek_overview")}
              </TabsTrigger>
              <TabsTrigger value="history" className="h-full flex-none px-3 text-body-compact">
                {t("casePeek_caseHistory")}
              </TabsTrigger>
            </TabsList>
          </div>
        </>
      }
    >
      <TabsContent value="overview" className="outline-none">
        <CasePeekOverview record={record} now={now} stage={stage} extras={extras} />
      </TabsContent>
      <TabsContent value="history" className="outline-none">
        <CasePeekHistory record={record} now={now} />
      </TabsContent>
    </SidePanel>
  );
}

function CasePeekOverview({
  record,
  now,
  stage,
  extras,
}: {
  record: CaseRecord;
  now: number;
  stage: string;
  extras: ReturnType<typeof peekExtras>;
}) {
  const t = useTranslations();
  const settled = useSettledCaseTasks();
  const tasks = (extras.tasks ?? []).filter((task) => !settled.has(task.id));
  // The latest sitting that has a business of the day recorded.
  const latest = useMemo(
    () => hearingRecords(record).find((h) => h.summary && h.on <= dayStamp(now)),
    [record, now],
  );
  const { run: actOn, layer: actLayer } = useCaseTaskAct(record, now);
  const accessCode = useVisibleAccessCode(record);
  const caseType = useCaseTypeLabel(record);

  return (
    /* 32px between the facts, the pending tasks and the last hearing, so each
       heading starts a block of its own rather than running on from the one
       above (owner, Dec 17; 40px read too loose). */
    <div className="flex flex-col gap-8 pt-6">
      <DescriptionList>
        {/* A row of its own, not a third item on the number line, where it wrapped on a
            phone (owner, Dec 22). */}
        {caseType ? <PeekRow term={t("casePeek_caseType")}>{caseType}</PeekRow> : null}
        {/* The primary stage is the case's Stage (LCY-02); where the case sits
            inside it is a note under it, not a replacement for it. */}
        <PeekRow term={t("casePeek_stage")}>
          {stage}
          {!record.disposal && record.substage ? (
            <span className="block text-caption font-normal text-muted-foreground">
              {record.substage}
            </span>
          ) : null}
        </PeekRow>
        {record.nextHearing ? (
          <PeekRow term={t("casePeek_nextPosting")}>
            {isSameDay(record.nextHearing.on, now)
              ? t("casePeek_today")
              : formatCaseDate(record.nextHearing.on)}
            {/* What it is listed for sits under the date, in the quiet ink the sides'
                second lines use (design critique, Dec 24). */}
            {record.nextHearing.purpose ? (
              <span className="mt-0.5 block font-normal text-muted-foreground">
                {record.nextHearing.purpose}
              </span>
            ) : null}
          </PeekRow>
        ) : null}
        <PartyRow
          term={t("casePeek_complainant")}
          name={record.parties.complainant}
          record={record}
          side="complainant"
        />
        <PartyRow
          term={t("casePeek_accused")}
          name={record.parties.accused}
          record={record}
          side="accused"
        />
        {/* Under the sides, as the case page puts it beside the advocates (lead
            designer, Dec 7): the same people see it, the same way. */}
        {accessCode ? (
          <PeekRow
            term={
              <AccessCodeLabel label={t("casePeek_accessCode")} code={accessCode} record={record} />
            }
          >
            <AccessCodeValue code={accessCode} />
          </PeekRow>
        ) : null}
        {extras.chequeAmount ? (
          /* One label for both types where a court hears PSS cases, which have no cheque
             (navigation PRD CSL-35; owner, Dec 22). A cheque-only court keeps its own. */
          <PeekRow term={t(caseType ? "casePeek_dishonouredAmount" : "casePeek_chequeAmount")}>
            {formatChequeAmount(extras.chequeAmount)}
          </PeekRow>
        ) : null}
        <PeekRow term={t("casePeek_caseFiledOn")}>{formatCaseDate(record.filedOn)}</PeekRow>
      </DescriptionList>

      {/* Pending work comes before the last hearing: what still has to be done
          before the next posting outranks the record of the one that passed. */}
      {tasks.length > 0 ? (
        <PendingTasks key={record.id} caseId={record.id} tasks={tasks} now={now} onAct={actOn} />
      ) : null}
      {actLayer}

      {latest ? (
        <LastHearingCard
          on={latest.on}
          purpose={latest.purpose}
          order={latest.summary as string}
          label={t("casePeek_businessOfTheDay")}
        />
      ) : record.previousHearingOn ? (
        <LastHearingCard
          on={record.previousHearingOn}
          purpose={record.substage ?? stageLabel(record.stage)}
          order={extras.orderOfTheDay ?? record.latestUpdate}
          label={extras.orderOfTheDay ? t("casePeek_orderOfTheDay") : t("casePeek_latestUpdate")}
        />
      ) : null}
    </div>
  );
}

/** Tasks shown before "Show more": past these the last hearing fell out of sight. */
const TASKS_SHOWN = 3;

function PendingTasks({
  caseId,
  tasks,
  now,
  onAct,
}: {
  caseId: string;
  tasks: CaseTask[];
  now: number;
  onAct: (task: CaseTask) => void;
}) {
  const t = useTranslations();
  const [expanded, setExpanded] = useState(false);
  const more = tasks.length - TASKS_SHOWN;
  return (
    <section className="flex flex-col gap-4">
      <SectionHeading count={tasks.length}>{t("casePeek_pendingBeforeTheHearing")}</SectionHeading>
      {/* One divided list, as the Hearings side panel and the case's Take
          action card draw tasks (owner, Dec 17), not a stack of grey boxes. */}
      <ItemGroup className="-mt-1">
        {(expanded ? tasks : tasks.slice(0, TASKS_SHOWN)).map((task, index) => (
          <Fragment key={task.id}>
            {index > 0 ? <ItemSeparator className="my-0 bg-hairline" /> : null}
            <TaskRow caseId={caseId} task={task} now={now} onAct={onAct} />
          </Fragment>
        ))}
      </ItemGroup>
      {/* Home's "Show N more", so it is one control across the product. */}
      {more > 0 ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-mt-2 -ml-3 self-start"
          aria-expanded={expanded}
          onClick={() => setExpanded((current) => !current)}
        >
          {expanded ? t("casePeek_showFewer") : t("casePeek_showMore", { count: more })}
          <ChevronDownIcon
            data-icon="inline-end"
            aria-hidden
            className={cn("motion-safe:transition-transform", expanded && "rotate-180")}
          />
        </Button>
      ) : null}
    </section>
  );
}

/**
 * Compact rows (owner, Sept 11) — the peek is a staff inspector, not citizen copy, and
 * at 16px the term and value sat one step under the 20px title with the same weight, so
 * the panel read flat. At 14px the rows drop a clear step below the title, the term goes
 * quiet and the value carries the line. The primitive's per-row full border softens to a
 * hairline so the list reads as a spec, not a grid.
 */
function PeekRow({ term, children }: { term: ReactNode; children: ReactNode }) {
  return (
    <DescriptionRow className="border-hairline py-2.5">
      <DescriptionTerm>{term}</DescriptionTerm>
      <DescriptionDetails className="font-medium">{children}</DescriptionDetails>
    </DescriptionRow>
  );
}

/** A side of the cause title: who they are, whether they are your client, and their
 *  advocates in smaller, quieter type, named as advocates so they never read as parties
 *  (design critique, Dec 24). */
function PartyRow({
  term,
  name,
  record,
  side,
}: {
  term: string;
  name: string;
  record: CaseRecord;
  side: CounselSide;
}) {
  const t = useTranslations();
  /* A litigant reading their own case has no client, and is none of the advocates. */
  const asAdvocate = useProfile().profileRole !== "litigant";
  const yourClient = asAdvocate && viewerSides(record).includes(side);
  return (
    <DescriptionRow className="border-hairline py-2.5">
      <DescriptionTerm>{term}</DescriptionTerm>
      <DescriptionDetails className="flex min-w-0 flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
          {name}
          {yourClient ? (
            <Badge variant="ghost" className="bg-brand-muted text-brand-muted-foreground">
              {t("casePeek_yourClient")}
            </Badge>
          ) : null}
        </span>
        <CaseAdvocates
          record={record}
          side={side}
          more="text"
          lead={t(
            counselFor(record, side).length === 1
              ? "casePeek_advocateLead"
              : "casePeek_advocatesLead",
          )}
          you={yourClient ? isViewer : undefined}
        />
      </DescriptionDetails>
    </DescriptionRow>
  );
}

/** Group label, not a page heading — the design keeps these quiet. */
function SectionHeading({ count, children }: { count?: number; children: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <h3 className="text-caption text-muted-foreground">{children}</h3>
      {count === undefined ? null : <Badge variant="secondary">{count}</Badge>}
    </div>
  );
}

/**
 * Heading and order label follow one signal, and Overview applies the
 * same rule: it is a direction only when the court actually directed
 * something. Without an order of the day this is the latest update on
 * the hearing that happened, not a direction.
 */
function LastHearingCard({
  on,
  purpose,
  order,
  label,
}: {
  on: string;
  purpose: string;
  order: string;
  /** What the text is: the business of the day, or a fallback note. */
  label: string;
}) {
  const t = useTranslations();
  const day = new Date(`${on}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
  });
  const month = new Date(`${on}T00:00:00`).toLocaleDateString("en-IN", {
    month: "short",
  });

  return (
    <section className="flex flex-col gap-4">
      <SectionHeading>{t("casePeek_lastHearing")}</SectionHeading>
      <Card size="sm">
        <CardHeader>
          <div className="flex items-start gap-4">
            <div
              className="flex size-12 shrink-0 flex-col items-center justify-center rounded-lg bg-brand-muted"
              aria-hidden
            >
              <span className="text-body font-semibold text-brand-muted-foreground">{day}</span>
              <span className="text-caption text-brand-muted-foreground">{month}</span>
            </div>
            <div className="flex min-w-0 flex-col gap-1">
              <CardTitle className="text-body font-medium">{formatWeekdayDate(on)}</CardTitle>
              <CardDescription className="text-body-compact">{purpose}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-2 rounded-md bg-surface-sunken p-4">
            <p className="text-body-compact font-medium text-foreground">{label}</p>
            <p className="text-body-compact text-muted-foreground">{order}</p>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}

/**
 * A task row's box: its text lines up with the section heading, while the
 * hover fill reaches 12px past it on both sides (owner, Dec 17: flush with the
 * text it read cramped). `w-auto` lets the negative margins widen it.
 */
const PEEK_TASK_ROW = "-mx-3 w-auto items-start gap-3 px-3 py-2.5";

function TaskRow({
  caseId,
  task,
  now,
  onAct,
}: {
  caseId: string;
  task: CaseTask;
  now: number;
  onAct: (task: CaseTask) => void;
}) {
  const t = useTranslations();
  const due = formatDueStatus(task.dueOn, now);
  /* Who holds it beats when it is due — the due status is already on the
     right, and it now carries the formatted date, so the fallback takes
     that rather than formatting the same day a second time. The drawer
     states the deadline as one line and does not rank it: it is a glance at
     a case, not the case file's queue of work. */
  const detail = task.note
    ? task.note
    : task.assignedTo && task.markedOn
      ? t("casePeek_assignedToAssignedToMarkedFormat", {
          assignedTo: task.assignedTo,
          formatCaseDate: formatCaseDate(task.markedOn),
        })
      : due.on;

  const dueLabel = (
    <p
      className={cn(
        /* 4px more than the gap above, so the deadline stands apart from
           the line saying who holds the task (owner, Dec 17). */
        "mt-1 text-caption tabular-nums",
        due.overdue ? "font-medium text-destructive-ink" : "text-muted-foreground",
      )}
    >
      {translateText(t, due.label)}
    </p>
  );

  /* The row every task list draws (owner, Dec 17): the kind's icon, the task,
     the line saying who holds it, then its deadline, overdue in red as on the
     Hearings side panel. A task that names its verb offers it as a full-width
     outline button under the row's text (owner, Dec 17): the peek's verbs run
     long ("Upload production memo"), and beside the text they squeezed the
     task and pushed the deadline onto two lines. Without a verb the whole row opens where the task is
     handled, and a chevron says so. */
  const head = (
    <>
      <ItemTitle className="line-clamp-none text-body-compact font-medium text-foreground">
        {task.title}
      </ItemTitle>
      <ItemDescription className="line-clamp-none text-caption">{detail}</ItemDescription>
    </>
  );
  /* The icon's well turns white under the hover fill, as on the Hearings
     side panel, so it stays a well rather than sinking into the fill. */
  const icon = task.kind ? (
    <TaskKindIcon kind={task.kind} className="transition-colors group-hover/item:bg-card" />
  ) : null;

  if (task.action) {
    return (
      <Item role="listitem" size="sm" className={PEEK_TASK_ROW}>
        {icon}
        <ItemContent className="min-w-0 gap-1">
          {head}
          {dueLabel}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-2 w-full"
            onClick={() => onAct(task)}
          >
            {task.action.label}
          </Button>
        </ItemContent>
      </Item>
    );
  }

  return (
    <Item asChild size="sm" className={PEEK_TASK_ROW}>
      <Link href={caseSectionHref(caseId, "applications")} role="listitem">
        {icon}
        <ItemContent className="min-w-0 gap-1">
          {head}
          {dueLabel}
        </ItemContent>
        <ChevronRightIcon
          aria-hidden
          className="size-4 shrink-0 self-center text-muted-foreground"
        />
      </Link>
    </Item>
  );
}

/**
 * The case so far, oldest first: the filing, every hearing with its business
 * of the day, and the disposal. A long BOTD shows two lines and opens in place.
 */
function CasePeekHistory({ record, now }: { record: CaseRecord; now: number }) {
  const items = useMemo(() => {
    const today = dayStamp(now);
    const milestones = peekHistory(record, now);
    const filed = milestones[0];
    const disposal = record.disposal
      ? milestones.find((item) => item.on === record.disposal?.on)
      : undefined;
    const hearings = hearingRecords(record)
      .filter((h) => !(record.disposal && h.on === dayStamp(record.disposal.on)))
      .reverse()
      .map((h) => ({
        key: h.id,
        on: h.on,
        title: h.purpose,
        botd: h.summary,
        status: (h.on > today ? "future" : h.on === today ? "current" : "past") as
          "past" | "current" | "future",
      }));
    return [
      { key: "filed", on: filed.on, title: filed.title, botd: undefined, status: filed.status },
      ...hearings,
      ...(disposal
        ? [
            {
              key: "disposal",
              on: disposal.on,
              title: disposal.title,
              botd: undefined,
              status: disposal.status,
            },
          ]
        : []),
    ];
  }, [record, now]);

  return (
    <div className="pt-6">
      <Timeline>
        {items.map((item) => (
          <TimelineItem
            key={item.key}
            status={item.status}
            title={item.title}
            description={formatCaseDate(item.on)}
          >
            {item.botd ? <BotdText text={item.botd} /> : null}
          </TimelineItem>
        ))}
      </Timeline>
    </div>
  );
}
