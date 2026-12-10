"use client";

import { REGISTER_TABLE_ONLY } from "@/components/cases/register-layout";
import { cn } from "@/lib/utils";
import { Fragment, useRef, useState, type ReactNode } from "react";
import { CaseLink as Link, useCaseReader } from "@/components/cases/case-reader";
import { ArchiveIcon } from "lucide-react";
import { notify } from "@/components/feedback";

import { CaseHearingsDialog } from "@/components/cases/case-hearings-dialog";
import {
  DueStatusLine,
  PendingTaskRow,
  RestingCard,
  TaskNote,
} from "@/components/cases/case-overview-card";
import { CaseAdvocates } from "@/components/cases/case-advocates";
import { CaseNumberLine, CaseStageBadges } from "@/components/cases/case-header-parts";
import { CaseStage } from "@/components/cases/case-identity";
import {
  caseNumberHistory,
  closingStage,
  secondaryStageLabel,
  secondaryStages,
  type ClosingStage,
} from "@/lib/cases/header";
import { BondTaskRow, useBondTaskVisible } from "@/components/cases/case-bail-flow";
import { useRemovalConsentTask } from "@/components/cases/removal-consent-task";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardContent } from "@/components/ui/card";
import { ItemGroup, ItemSeparator } from "@/components/ui/item";
import { Separator } from "@/components/ui/separator";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  caseOverviewModel,
  type OverviewHearingStatus,
  type OverviewNextHearing,
  type OverviewTask,
} from "@/lib/cases/overview";
import { caseUpdateLines, rebaseCaseUpdates, type CaseUpdateLine } from "@/lib/cases/case-updates";
import {
  CaseHistoryList,
  CategoryBadge,
  useEventLabel,
} from "@/components/employee/grouped-case-history";
import { Timeline, TimelineItem } from "@/components/ui/timeline";
import type { HistoryRow } from "@/lib/employee/grouped-case-history";
import { caseSectionHref } from "@/lib/cases/sections";
import { counselFor, formatCaseDate, outcomeLabel, type CaseRecord } from "@/lib/cases/types";
import { useTranslations } from "next-intl";
import { translateText } from "@/i18n/translate-text";

const BOND_TASK_ID = "bond";
const CONSENT_TASK_ID = "removal-consent";

/**
 * Overview is two panels (§5): where the case stands (next hearing, then the
 * updates down to the last order) and what is owed on it (pending tasks). The hearing
 * block never drops out, so the hearings record stays reachable on a case
 * with nothing listed, disposed ones included (OVW-04).
 *
 * **Read by the court** (owner, 2026-10-23), it is the court's overview, not the
 * advocate's: no View All Hearings — its Hearings tab is one press away — and Take
 * action holds the court's own work on the case, never the advocate's. Case updates
 * are the same on both sides and come from the open case (§5; PRD check, Dec 10): the
 * court once read a demo listing's history here, the same on every case.
 */
export function CaseOverview({ record, now }: { record: CaseRecord; now: number }) {
  const t = useTranslations();
  const court = useCaseReader() === "court";
  const model = caseOverviewModel(record, now);
  const [archived, setArchived] = useState<string[]>([]);

  /* Archiving moves a task to the Archive tab of the Pending tasks page. The
     prototype keeps it in memory, so Undo is the way back. */
  function archive(id: string, title: string) {
    setArchived((current) => [...current, id]);
    notify.neutral(t("caseOverview_taskArchived"), {
      icon: ArchiveIcon,
      description: `${title}. You can find it under Take action, Archive.`,
      action: {
        label: t("caseOverview_undo"),
        onClick: () => setArchived((current) => current.filter((item) => item !== id)),
      },
    });
  }

  const bondVisible = useBondTaskVisible();
  const bondTask =
    /* A disposed case takes no fresh bail filings, so it owes no bond. The bond is the
       advocate's to file; the court does not see it as its own task. */
    !court && bondVisible && !record.disposal && !archived.includes(BOND_TASK_ID) ? (
      <BondTaskRow
        nextHearingOn={record.nextHearing?.on ?? null}
        now={now}
        onArchive={() => archive(BOND_TASK_ID, t("caseOverview_bailBond"))}
      />
    ) : null;
  const removalConsent = useRemovalConsentTask(record.id, () =>
    archive(CONSENT_TASK_ID, t("caseOverview_respondToARemovalRequest")),
  );
  const consentTask =
    !court && removalConsent.visible && !archived.includes(CONSENT_TASK_ID)
      ? removalConsent.row
      : null;
  const tasks = (court ? courtTasks(record) : model.tasks).filter(
    (task) => !archived.includes(task.id),
  );

  return (
    <TooltipProvider>
      <div className="flex min-w-0 flex-col gap-4">
        {/* Case details run as one flat strip above the cards (owner, Dec 2):
            as a card of their own they got lost among the others. */}
        <CaseDetailsStrip record={record} />
        <div className="grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-2">
          <RestingCard className="gap-4">
            <CardContent>
              <NextHearingBlock record={record} next={model.nextHearing} court={court} />
            </CardContent>
            {model.updates.length > 0 ? (
              <>
                <Separator className="bg-hairline" />
                <CardContent>
                  <CaseUpdatesBlock record={record} updates={model.updates} />
                </CardContent>
              </>
            ) : null}
          </RestingCard>
          <RestingCard>
            <CardContent>
              <PendingTasksBlock
                tasks={tasks}
                caption={court ? null : model.tasksCaption}
                bondTask={bondTask}
                consentTask={consentTask}
                onArchive={archive}
              />
            </CardContent>
          </RestingCard>
        </div>
      </div>
    </TooltipProvider>
  );
}

const CASE_DETAILS_HEADING = "overview-case-details";
const NEXT_HEARING_HEADING = "overview-next-hearing";
const PENDING_TASKS_HEADING = "overview-pending-tasks";
const CASE_UPDATES_HEADING = "overview-case-updates";

/** A block's title with its one route out opposite. */
function BlockHeader({
  id,
  title,
  count,
  action,
}: {
  id: string;
  title: string;
  count?: number;
  action?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <div className="flex min-w-0 items-center gap-2">
        <h2 id={id} className="text-body font-semibold text-foreground">
          {title}
        </h2>
        {count === undefined ? null : (
          <Badge variant="secondary" className="tabular-nums">
            {count}
          </Badge>
        )}
      </div>
      {action}
    </div>
  );
}

const CLOSING_STAGE_KEY = {
  "post-judgement": "caseHeader_stagePostJudgement",
  "post-disposal": "caseHeader_stagePostDisposal",
} as const satisfies Record<ClosingStage, string>;

/**
 * Where the case stands and who is on record: the facts that sat in a row under
 * the page title until Nov 30, when the owner and lead designer moved them out
 * so the header could shrink to the name and number and stay in view. Same
 * facts, same wording, nothing added.
 *
 * The page's white fill without the cards' lift, and no title, since every
 * fact names itself and the whole page is the case's details (owner, Dec 2).
 * The heading stays for screen readers, naming the region. On a phone or an
 * iPad mini upright the facts are rows in one card, label left and value
 * right, ruled off from each other (owner, Sept 21). Wider (`DETAILS_WIDE`)
 * each fact is a card of its own, label over value, in equal columns: one
 * strip parted by hairlines never looked evenly divided, since the facts are
 * shorter than their columns (owner, Dec 7).
 *
 * A case with no parties yet is titled by its number, so the number and its
 * history read here instead of under a party name.
 */
function CaseDetailsStrip({ record }: { record: CaseRecord }) {
  const t = useTranslations();
  const hasParties = record.parties.complainant.length > 0 && record.parties.accused.length > 0;
  const complainantCounsel = counselFor(record, "complainant");
  const accusedCounsel = counselFor(record, "accused");

  return (
    <section
      aria-labelledby={CASE_DETAILS_HEADING}
      className="min-w-0 rounded-xl bg-card px-6 py-2 md:pointer-fine:bg-transparent md:pointer-fine:p-0 lg:bg-transparent lg:p-0"
    >
      <h2 id={CASE_DETAILS_HEADING} className="sr-only">
        {t("caseOverview_caseDetails")}
      </h2>
      <dl className="flex min-w-0 flex-col divide-y divide-hairline md:pointer-fine:grid md:pointer-fine:grid-flow-col md:pointer-fine:auto-cols-fr md:pointer-fine:gap-4 md:pointer-fine:divide-y-0 lg:grid lg:grid-flow-col lg:auto-cols-fr lg:gap-4 lg:divide-y-0">
        {hasParties ? null : (
          <DetailsFact label={t("caseHeader_caseNumber")}>
            <CaseNumberLine
              caseNumber={record.caseNumber}
              history={caseNumberHistory(record)}
              className="text-foreground"
            />
          </DetailsFact>
        )}
        <DetailsFact label={t("caseHeader_stage")}>
          {record.disposal ? (
            <CaseStageBadges
              stage={
                <Badge variant="info" className="shrink-0">
                  {t(CLOSING_STAGE_KEY[closingStage(record.disposal.outcome)])}
                </Badge>
              }
              outcome={
                <Badge variant="secondary" className="shrink-0">
                  {outcomeLabel(record.disposal.outcome)}
                </Badge>
              }
              subStages={[]}
            />
          ) : (
            <CaseStageBadges
              stage={<CaseStage record={record} detail={false} />}
              subStages={secondaryStages(record).map(secondaryStageLabel)}
            />
          )}
        </DetailsFact>
        {/* A live case has its date in Next hearing below; a disposed one has
            no date left, and the day it ended is part of what it is. */}
        {record.disposal ? (
          <DetailsFact label={t("caseHeader_disposed")}>
            <span className="tabular-nums">{formatCaseDate(record.disposal.on)}</span>
          </DetailsFact>
        ) : null}
        {/* A side with no advocate still gets its row (owner, Sept 24): the
            complaint is the complainant's own filing, so no advocate there means
            they appear in person; the accused may simply not have appeared yet. */}
        <DetailsFact label={t("caseOverview_complainantAdvocates")}>
          {complainantCounsel.length > 0 ? (
            <CaseAdvocates record={record} side="complainant" more="text" />
          ) : (
            <span className="font-normal text-muted-foreground">
              {t("caseHeader_partyInPerson")}
            </span>
          )}
        </DetailsFact>
        <DetailsFact label={t("caseOverview_accusedAdvocates")}>
          {accusedCounsel.length > 0 ? (
            <CaseAdvocates record={record} side="accused" more="text" />
          ) : (
            <span className="font-normal text-muted-foreground">
              {t("caseHeader_noneOnRecord")}
            </span>
          )}
        </DetailsFact>
      </dl>
    </section>
  );
}

/**
 * Where each fact is a card of its own (`CaseDetailsStrip`): a mouse at `md`
 * and up, and anything 1024px wide or more (iPad Pro upright, either iPad on
 * its side, desktop). Narrower under a finger (phones, iPad mini upright)
 * they stay rows. Tailwind has no "or", so each rule is written for both.
 */
const DETAILS_WIDE =
  "md:pointer-fine:flex-col md:pointer-fine:items-stretch md:pointer-fine:justify-start md:pointer-fine:gap-2 md:pointer-fine:rounded-xl md:pointer-fine:bg-card md:pointer-fine:px-6 md:pointer-fine:py-4 " +
  "lg:flex-col lg:items-stretch lg:justify-start lg:gap-2 lg:rounded-xl lg:bg-card lg:px-6 lg:py-4";

/** One fact: its own card, label over value, when wide; a row beside it otherwise. */
function DetailsFact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={cn("flex min-w-0 items-center justify-between gap-4 py-2", DETAILS_WIDE)}>
      <dt className="shrink-0 text-caption font-medium text-muted-foreground">{label}</dt>
      {/* min-h-6 keeps every value on one baseline; the counsel +N chip
          reaches its 40px target through its own `after:` inset. */}
      <dd className="flex min-h-6 min-w-0 items-center justify-end gap-1 text-body-compact font-medium text-foreground md:pointer-fine:justify-start lg:justify-start">
        {children}
      </dd>
    </div>
  );
}

/** Line height at rest; the `after:` inset carries the 40px target. */
const BLOCK_LINK =
  "relative h-6 px-0 text-body-compact after:absolute after:-inset-x-2 after:-inset-y-2";

/**
 * Info and success stroke in their own colour; warning strokes in its ink,
 * because the warning hue stays under 3:1 on the sunken well in light theme
 * (ACCESSIBILITY 6).
 */
const WELL_CHIP_STROKE: Record<OverviewHearingStatus["variant"], string> = {
  info: "border-info",
  success: "border-success",
  warning: "border-warning-ink",
  secondary: "border-border",
};

function NextHearingBlock({
  record,
  next,
  court,
}: {
  record: CaseRecord;
  next: OverviewNextHearing;
  court: boolean;
}) {
  const t = useTranslations();
  const [hearingsOpen, setHearingsOpen] = useState(false);
  const hearingsTriggerRef = useRef<HTMLAnchorElement | null>(null);
  const tile = next.tile;

  return (
    <section
      aria-labelledby={NEXT_HEARING_HEADING}
      className="@container flex min-w-0 flex-col gap-3"
    >
      <BlockHeader
        id={NEXT_HEARING_HEADING}
        title={t("caseOverview_nextHearing")}
        action={
          /* Not for the court: its Hearings tab is one press away. */
          court ? undefined : (
            /* Opens the hearings record over the case. Still an anchor with a
             real href, so modified clicks open the page they always have. */
            <Button variant="link" asChild className={BLOCK_LINK}>
              <Link
                ref={hearingsTriggerRef}
                href={caseSectionHref(record.id, "hearings")}
                onClick={(event) => {
                  if (
                    event.defaultPrevented ||
                    event.metaKey ||
                    event.ctrlKey ||
                    event.shiftKey ||
                    event.altKey ||
                    event.button !== 0
                  ) {
                    return;
                  }
                  event.preventDefault();
                  setHearingsOpen(true);
                }}
              >
                {t("caseOverview_viewAllHearings")}
              </Link>
            </Button>
          )
        }
      />

      {tile ? (
        /* The split is keyed to the well's own width, not the viewport's, and
           `@sm` is in rem, so at 200% text zoom it stacks instead of squeezing
           the purpose into a sliver (ACCESSIBILITY 10). */
        <div className="flex min-w-0 flex-col gap-3 rounded-lg bg-surface-sunken p-4 @sm:flex-row @sm:items-center @sm:gap-4">
          {/* One date, so one `<time>`: the face is split for the eye and the
              accessible name carries it whole. */}
          <time dateTime={tile.iso} className="flex shrink-0 items-center gap-3 @sm:w-36">
            <span className="sr-only">{tile.full}</span>
            <span aria-hidden className="text-title font-semibold tabular-nums text-foreground">
              {tile.day}
            </span>
            <span aria-hidden className="flex flex-col">
              {/* Month and year lead: with the day numeral they are the date.
                  The weekday is the aid, so it takes the quiet line. */}
              <span className="text-body-compact font-medium text-foreground">
                {tile.monthYear}
              </span>
              <span className="text-caption font-medium text-muted-foreground">{tile.weekday}</span>
            </span>
          </time>

          <Separator orientation="vertical" className="bg-hairline @max-sm:hidden" />

          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-1.5 empty:hidden">
              {tile.today ? (
                <Badge variant="warning" className={WELL_CHIP_STROKE.warning}>
                  {t("caseOverview_today")}
                </Badge>
              ) : null}
              {next.status ? (
                <Badge
                  variant={next.status.variant}
                  className={WELL_CHIP_STROKE[next.status.variant]}
                >
                  {next.status.label}
                </Badge>
              ) : null}
            </div>
            {/* Never clamped: this is the clause the day exists for, and it
                runs longer in Indic scripts (ACCESSIBILITY 13). */}
            {next.purpose ? (
              <p className="text-body-compact font-medium text-foreground">{next.purpose}</p>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="flex min-w-0 flex-col gap-1 rounded-lg bg-surface-sunken p-4">
          <p className="text-body-compact font-medium text-foreground">
            {translateText(t, next.on)}
          </p>
          {next.last ? (
            <p className="text-caption font-medium text-muted-foreground">
              {t("caseOverview_lastHeardOnOnValue", {
                on: next.last.on,
                value: (next.last.purpose ? ` · ${next.last.purpose}` : null) ?? "",
              })}
            </p>
          ) : null}
        </div>
      )}

      <CaseHearingsDialog
        record={record}
        open={hearingsOpen}
        onOpenChange={setHearingsOpen}
        triggerRef={hearingsTriggerRef}
      />
    </section>
  );
}

function CaseUpdatesBlock({ record, updates }: { record: CaseRecord; updates: HistoryRow[] }) {
  const t = useTranslations();
  const reader = useCaseReader();
  const court = reader === "court";
  return (
    <section
      id="case-timeline"
      aria-labelledby={CASE_UPDATES_HEADING}
      className="flex min-w-0 scroll-mt-6 flex-col gap-3"
    >
      <BlockHeader
        id={CASE_UPDATES_HEADING}
        title={t("caseOverview_caseUpdates")}
        action={
          <Button variant="link" asChild className={BLOCK_LINK}>
            <Link href={caseSectionHref(record.id, "case-history")}>
              {t("caseOverview_viewAllUpdates")}
            </Link>
          </Button>
        }
      />
      {court ? (
        /* The court's grouped list: an application or a process is one line that opens
           to its events (OVW-18), and each line names its category (OVW-09). With no
           filter: View all updates holds the whole history. */
        <CaseHistoryList rows={rebaseCaseUpdates(updates, reader)} filter={false} category />
      ) : (
        <CaseUpdateLines updates={caseUpdateLines(updates)} />
      )}
    </section>
  );
}

/**
 * The advocate's Case updates: one line per update, newest first (owner, Dec 10: the
 * court's grouped list was too crowded here). Each line is its name, then its category
 * and date (OVW-19, OVW-09, OVW-07); the whole line opens its record (OVW-08). The last
 * order sits on a sunken well with its badge under the name and its diary text in full
 * (OVW-16, OVW-17), as the court's list has it.
 */
function CaseUpdateLines({ updates }: { updates: CaseUpdateLine[] }) {
  const t = useTranslations();
  const eventLabel = useEventLabel();
  return (
    <Timeline aria-label={t("caseOverview_caseUpdatesNewestFirst")}>
      {updates.map((update) => {
        const body = (
          <>
            <p className="min-w-0 text-body-compact font-medium text-foreground">
              {eventLabel(update.title, update.titleValues)}
            </p>
            {update.last ? (
              <Badge variant="info">{t("employeeGroupedCaseHistory_lastOrder")}</Badge>
            ) : null}
            {update.note ? (
              <p className="text-body-compact text-muted-foreground">{update.note}</p>
            ) : null}
            <span className="flex flex-wrap items-center gap-2">
              <CategoryBadge type={update.type} />
              <span className="text-caption font-medium tabular-nums text-muted-foreground">
                {formatCaseDate(update.on)}
              </span>
            </span>
          </>
        );
        const frame = cn(
          "-mx-2 -my-1.5 flex min-h-10 min-w-0 flex-col gap-1 rounded-lg px-2 py-1.5",
          update.last && "mx-0 my-0 border border-hairline bg-surface-sunken px-3 py-2",
        );
        return (
          <TimelineItem
            key={update.id}
            status={update.last ? "current" : "past"}
            aria-current={update.last ? "true" : undefined}
            className="pb-0"
          >
            {/* Spacing inside the item, so the line runs on to the next circle, as in
                the court's list (owner, Dec 10). */}
            <div className="pb-4 group-last/timeline-item:pb-0">
              {/* The whole line is the link, bled out so the hover fill clears the text
                  while the text stays on the column. */}
              {update.href ? (
                <Link
                  href={update.href}
                  className={cn(
                    frame,
                    "outline-none hover:bg-surface-sunken focus-visible:ring-3 focus-visible:ring-ring/50",
                  )}
                >
                  {body}
                </Link>
              ) : (
                <div className={frame}>{body}</div>
              )}
            </div>
          </TimelineItem>
        );
      })}
    </Timeline>
  );
}

function PendingTasksBlock({
  tasks,
  caption,
  bondTask,
  consentTask,
  onArchive,
}: {
  tasks: OverviewTask[];
  caption: string | null;
  bondTask?: ReactNode;
  consentTask?: ReactNode;
  onArchive: (id: string, title: string) => void;
}) {
  const t = useTranslations();
  const count = tasks.length + (bondTask ? 1 : 0) + (consentTask ? 1 : 0);
  return (
    <section aria-labelledby={PENDING_TASKS_HEADING} className="flex min-w-0 flex-col gap-1">
      <BlockHeader id={PENDING_TASKS_HEADING} title={t("caseOverview_takeAction")} count={count} />
      {count === 0 ? (
        <p className="pt-2 text-body-compact text-muted-foreground">
          {t("caseOverview_nothingIsPendingOnThisCase")}
        </p>
      ) : (
        <>
          {caption ? (
            <p className="text-caption font-medium text-muted-foreground">{caption}</p>
          ) : null}
          {/* One divided list, not N stacked panels. */}
          <ItemGroup aria-label={t("caseOverview_takeAction")}>
            {consentTask}
            {tasks.map((task, index) => (
              <Fragment key={task.id}>
                {index > 0 || consentTask ? (
                  <ItemSeparator className={cn("my-0 bg-hairline", REGISTER_TABLE_ONLY)} />
                ) : null}
                <PendingTaskRow
                  title={task.title}
                  respond={{
                    href: task.respondHref ?? task.action?.href ?? task.href,
                  }}
                  onArchive={() => onArchive(task.id, task.title)}
                >
                  {task.due ? <DueStatusLine {...task.due} /> : null}
                  {task.detail ? <TaskNote>{task.detail}</TaskNote> : null}
                </PendingTaskRow>
              </Fragment>
            ))}
            {bondTask ? (
              <>
                {tasks.length > 0 || consentTask ? (
                  <ItemSeparator className={cn("my-0 bg-hairline", REGISTER_TABLE_ONLY)} />
                ) : null}
                {bondTask}
              </>
            ) : null}
          </ItemGroup>
        </>
      )}
    </section>
  );
}

/**
 * The court's own pending work on a case, in place of the advocate's (owner,
 * 2026-10-23). **Demo rows**, the same two on every case: an order awaiting the
 * magistrate's signature and an application to be onboarded. Not drawn from any store.
 */
function courtTasks(record: CaseRecord): OverviewTask[] {
  return [
    {
      id: "court-sign-order",
      title: "Sign the order of the last hearing",
      detail: "Drafted after the hearing and sent for your signature.",
      href: "/employee/pending-orders",
    },
    {
      id: "court-onboard-application",
      title: "Onboard an application",
      detail: "Filed by the accused. Onboard it, or list it for a hearing.",
      href: caseSectionHref(record.id, "applications"),
    },
  ];
}
