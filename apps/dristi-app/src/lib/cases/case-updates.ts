/**
 * The Overview's Case updates (view-case.md §5.2), in the court's grouped shape
 * (`HistoryRow`, `lib/employee/grouped-case-history.ts`), built from the open case's own
 * registers. The same on the court side and the citizen side (§5): the court once read a
 * demo listing's history here, the same on every case (PRD check, Dec 10).
 *
 * Newest first, down to and including the last order issued on the case (§5.2), which is
 * marked (`OVW-16`) and shows its diary text (`OVW-17`). With no order yet, every update.
 * An application or a process is one thread, its events inside it (`OVW-18`); every other
 * update is a line of its own. Only facts that already happened: dates are clipped to the
 * complaint window, so a featured pack from another story cannot leak into this case.
 */

import type { HistoryRow, ThreadStep, ThreadTone } from "../employee/grouped-case-history";
import { threadUpdatedOn } from "../employee/grouped-case-history";
import {
  applicationsFile,
  filingStatusLabel,
  isOnboardedStatus,
  othersTitle,
  submissionTypeLabel,
  type FilingStatus,
  type Submission,
} from "./applications";
import { rebaseCaseHref, type CaseReader } from "./case-reader";
import {
  hearingOnDate,
  hearingTypeFromCase,
  hearingTypeLabel,
  hearingsFile,
  isHearingHeld,
} from "./hearings";
import { ordersFile } from "./orders";
import {
  applicationStatusLabel,
  dayStamp,
  type ApplicationStatus,
  type CasePeekExtras,
} from "./peek";
import { channelStatusView, processStatus, type ProcessRound } from "./process-status";
import { applicationHref, caseSectionHref, hearingHref, orderHref } from "./sections";
import { outcomeLabel, type CaseRecord } from "./types";

type OrderRow = Extract<HistoryRow, { kind: "order" }>;
type ThreadRow = Extract<HistoryRow, { kind: "thread" }>;
type EventRow = Extract<HistoryRow, { kind: "event" }>;

/**
 * Update names from the event catalogue (PUCAR Dashboard 2027, Events/Case Updates;
 * OVW-19), as message keys with the braces filled in per case.
 */
const EVENT = {
  caseFiled: "caseUpdates_caseFiled",
  cognizanceTaken: "caseUpdates_cognizanceTaken",
  orderIssued: "caseUpdates_orderIssued",
  applicationFiled: "caseUpdates_applicationFiled",
  applicationOnboarded: "caseUpdates_applicationOnboarded",
  applicationAccepted: "caseUpdates_applicationAccepted",
  applicationRejected: "caseUpdates_applicationRejected",
  documentsSubmitted: "caseUpdates_documentsSubmittedBy",
  processIssued: "caseUpdates_processIssued",
  processPaid: "caseUpdates_processPaymentCompleted",
  processSent: "caseUpdates_processSent",
  processStatus: "caseUpdates_processStatusUpdated",
} as const;

export function caseUpdates(record: CaseRecord, extras: CasePeekExtras, now: number): HistoryRow[] {
  const today = dayStamp(now);
  const filedOn = dayStamp(record.filedOn);
  const happened = (on: string) => {
    const day = dayStamp(on);
    return day >= filedOn && day <= today;
  };

  const orders = orderRows(record, happened);
  const orderIds = new Set(orders.map((order) => order.id));
  const threads = [
    ...applicationThreads(record, extras, happened, orderIds),
    ...processThreads(record, happened, orderIds),
  ];
  for (const order of orders) {
    order.affects = threads
      .filter((thread) => thread.steps.some((step) => step.orderId === order.id))
      .map((thread) => ({ id: thread.id, label: thread.label }));
  }

  const rows: HistoryRow[] = [...eventRows(record, extras, happened), ...orders, ...threads].sort(
    (a, b) => {
      const byDate = updatedOn(b).localeCompare(updatedOn(a));
      if (byDate !== 0) return byDate;
      const byKind = rank(b) - rank(a);
      return byKind !== 0 ? byKind : b.id.localeCompare(a.id);
    },
  );

  const last = rows.findIndex((row) => row.kind === "order");
  if (last < 0) return rows;
  const shown = rows.slice(0, last + 1);
  const lastOrder = shown[last];
  if (lastOrder?.kind === "order") lastOrder.last = true;
  return shown;
}

/**
 * The rows' links kept inside the reader's area: the court reads the case under
 * `/employee`. The list renders plain anchors, so they are moved here rather than by
 * `CaseLink`.
 */
export function rebaseCaseUpdates(rows: HistoryRow[], reader: CaseReader): HistoryRow[] {
  return rows.map((row): HistoryRow => {
    if (row.kind !== "event") return { ...row, href: rebaseCaseHref(row.href, reader) };
    return row.href ? { ...row, href: rebaseCaseHref(row.href, reader) } : row;
  });
}

function updatedOn(row: HistoryRow): string {
  return row.kind === "thread" ? threadUpdatedOn(row) : row.on;
}

/** Same day: the sitting first, then what moved a thread, the order, a filing. */
function rank(row: HistoryRow): number {
  if (row.kind === "thread") return 4;
  if (row.kind === "order") return 3;
  if (row.type === "hearing") return 5;
  return row.type === "filing" ? 1 : 2;
}

function eventRows(
  record: CaseRecord,
  extras: CasePeekExtras,
  happened: (on: string) => boolean,
): EventRow[] {
  const rows: EventRow[] = [
    {
      kind: "event",
      id: `${record.id}-filed`,
      on: dayStamp(record.filedOn),
      label: EVENT.caseFiled,
      type: "filing",
      href: caseSectionHref(record.id, "case-file"),
    },
  ];

  const lastHearingDay = record.previousHearingOn ? dayStamp(record.previousHearingOn) : null;
  if (record.previousHearingOn && happened(record.previousHearingOn)) {
    const title =
      extras.lastHearingPurpose ?? record.substage ?? hearingTypeLabel(hearingTypeFromCase(record));
    rows.push({
      kind: "event",
      id: `${record.id}-last-hearing`,
      on: dayStamp(record.previousHearingOn),
      label: extras.lastHearingStatus ? `${title} · ${extras.lastHearingStatus}` : title,
      type: "hearing",
      href: lastHearingHref(record),
    });
  }

  try {
    for (const hearing of hearingsFile(record).hearings) {
      if (!isHearingHeld(hearing) || !happened(hearing.on)) continue;
      if (lastHearingDay && dayStamp(hearing.on) === lastHearingDay) continue;
      rows.push({
        kind: "event",
        id: hearing.id,
        on: dayStamp(hearing.on),
        label: hearingTypeLabel(hearing.type),
        type: "hearing",
        href: hearingHref(record.id, hearing.id),
      });
    }
  } catch {
    /* No hearings register: the featured last sitting is already on the list. */
  }

  /* A document nobody decides (an objection, an affidavit, a memo) is one event, so it
     stays a line of its own. No note: `Submission.request` stays off every list (see
     `applications.ts`). */
  const roleOf = filerRoles(record);
  for (const submission of submissions(record)) {
    if (submission.kind !== "document" || submission.status !== "submitted") continue;
    if (!happened(submission.addedOn)) continue;
    rows.push({
      kind: "event",
      id: submission.id,
      on: dayStamp(submission.addedOn),
      label: EVENT.documentsSubmitted,
      labelValues: { side: filerSide(roleOf.get(submission.submittedById)) },
      type: "submissions",
      href: applicationHref(record.id, submission.id),
    });
  }
  return rows;
}

/** Published orders, and the disposal when no published order carries its day. */
function orderRows(record: CaseRecord, happened: (on: string) => boolean): OrderRow[] {
  const disposalDay = record.disposal ? dayStamp(record.disposal.on) : null;
  const rows: OrderRow[] = [];
  for (const order of ordersFile(record).orders) {
    if (order.status !== "published" || !happened(order.issuedOn)) continue;
    if (disposalDay && dayStamp(order.issuedOn) === disposalDay) continue;
    rows.push({
      kind: "order",
      id: order.id,
      on: dayStamp(order.issuedOn),
      ...(order.type === "order-for-taking-cognizance"
        ? { label: EVENT.cognizanceTaken }
        : { label: EVENT.orderIssued, labelValues: { title: order.title } }),
      type: "orders",
      summary: order.botd ?? "",
      /* Opens over Overview, so closing it leaves the reader there (Nov 30). */
      href: orderHref(record.id, order.id, "overview"),
      affects: [],
    });
  }
  if (record.disposal && happened(record.disposal.on)) {
    rows.push({
      kind: "order",
      id: `${record.id}-disposal`,
      on: dayStamp(record.disposal.on),
      label: EVENT.orderIssued,
      labelValues: { title: outcomeLabel(record.disposal.outcome) },
      type: "orders",
      summary: "",
      href: caseSectionHref(record.id, "orders-and-notifications"),
      affects: [],
    });
  }
  return rows;
}

/**
 * Each application both sides may see is one thread: filed, onboarded, and decided by
 * its order. The overview has no viewer, so it lists only what the Application Lifecycle
 * PRD shows everyone: an application the court has onboarded (ALC-17). The filer's own
 * not-yet-onboarded filings stay on the Applications tab, which knows who is looking.
 */
function applicationThreads(
  record: CaseRecord,
  extras: CasePeekExtras,
  happened: (on: string) => boolean,
  orderIds: Set<string>,
): ThreadRow[] {
  const decidedOn = new Map(
    ordersFile(record).orders.map((order) => [order.id, dayStamp(order.issuedOn)]),
  );
  const threads: ThreadRow[] = [];
  const titles = new Set<string>();

  for (const submission of submissions(record)) {
    if (submission.kind === "document" || !isOnboardedStatus(submission.status)) continue;
    titles.add(submission.title.trim().toLowerCase());
    /* {type} is the application's type; an Others application by its own title. */
    const type = othersTitle(submission) ?? submissionTypeLabel(submission.type);
    const number = submission.applicationNumber ? ` ${submission.applicationNumber}` : "";
    const steps: ThreadStep[] = [
      {
        on: dayStamp(submission.submittedOn ?? submission.addedOn),
        label: EVENT.applicationFiled,
        values: { type },
      },
    ];
    if (submission.onboardedOn) {
      steps.push({
        on: dayStamp(submission.onboardedOn),
        label: EVENT.applicationOnboarded,
        values: { type },
      });
    }
    const order = submission.linkedOrder;
    /* The deciding order's day; with no order on the register, the day it was set to
       be decided, so a decided application never reads as still waiting. */
    const decided =
      (order ? decidedOn.get(order.id) : undefined) ??
      (submission.decisionOn ? dayStamp(submission.decisionOn) : undefined);
    if (decided && (submission.status === "accepted" || submission.status === "rejected")) {
      steps.push({
        on: decided,
        label:
          submission.status === "accepted" ? EVENT.applicationAccepted : EVENT.applicationRejected,
        values: { type, number },
        ...(order && orderIds.has(order.id) ? { orderId: order.id } : {}),
      });
    }
    const shown = steps.filter((step) => happened(step.on));
    const first = shown[0];
    if (!first) continue;
    threads.push({
      kind: "thread",
      id: submission.id,
      on: first.on,
      label: submission.title,
      entity: "Application",
      type: "submissions",
      status: filingStatusLabel(submission.status),
      tone: filingTone(submission.status),
      open: submission.status === "pending-decision",
      href: applicationHref(record.id, submission.id),
      steps: shown,
    });
  }

  /* Applications the case's story names that its register does not hold. */
  for (const application of extras.applications ?? []) {
    if (titles.has(application.title.trim().toLowerCase())) continue;
    if (!happened(application.filedOn)) continue;
    const on = dayStamp(application.filedOn);
    threads.push({
      kind: "thread",
      id: application.id,
      on,
      label: application.title,
      entity: "Application",
      type: "submissions",
      status: application.statusLabel ?? applicationStatusLabel(application.status),
      tone: applicationTone(application.status),
      open: false,
      href: caseSectionHref(record.id, "applications"),
      steps: [{ on, label: EVENT.applicationFiled, values: { type: application.title } }],
    });
  }
  return threads;
}

/**
 * Each round of process to one person is one thread (`OVW-18`): issued by its order, the
 * fee paid, and each channel's latest status. A channel still waiting to go out has no
 * event yet.
 */
function processThreads(
  record: CaseRecord,
  happened: (on: string) => boolean,
  orderIds: Set<string>,
): ThreadRow[] {
  const threads: ThreadRow[] = [];
  for (const person of processStatus(record)) {
    for (const round of person.rounds) {
      const steps = roundSteps(round, orderIds).filter((step) => happened(step.on));
      const first = steps[0];
      if (!first) continue;
      const status = roundStatus(round);
      threads.push({
        kind: "thread",
        id: `process-${person.id}-${round.id}`,
        on: first.on,
        label: `${round.processes.join(" and ")} to ${person.name} (${person.role})`,
        entity: "Process",
        type: "process",
        status: channelStatusView(status).label,
        tone: PROCESS_TONE[status],
        open: status === "sent" || status === "pending-dispatch",
        href: caseSectionHref(record.id, "notice-process-status"),
        steps,
      });
    }
  }
  return threads;
}

function roundSteps(round: ProcessRound, orderIds: Set<string>): ThreadStep[] {
  const values = { process: round.processes.join(" and ") };
  const steps: ThreadStep[] = [];
  const issuedOn = round.order ? isoDay(round.order.on) : null;
  if (round.order && issuedOn) {
    steps.push({
      on: issuedOn,
      label: EVENT.processIssued,
      values,
      ...(round.order.id && orderIds.has(round.order.id) ? { orderId: round.order.id } : {}),
    });
  }
  const paid = round.channels
    .map((channel) => (channel.feePaidOn ? isoDay(channel.feePaidOn) : null))
    .filter((day): day is string => day !== null)
    .sort()[0];
  if (paid) steps.push({ on: paid, label: EVENT.processPaid, values });
  /* One event per day and outcome, however many channels carried it. */
  const seen = new Set<string>();
  for (const channel of round.channels) {
    if (channel.status === "pending-dispatch") continue;
    const on = isoDay(channel.statusOn);
    if (!on) continue;
    const step: ThreadStep =
      channel.status === "sent"
        ? { on, label: EVENT.processSent, values }
        : {
            on,
            label: EVENT.processStatus,
            values: { ...values, status: channelStatusView(channel.status).label },
          };
    const key = `${on}|${step.label}|${step.values?.status ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    steps.push(step);
  }
  return steps.sort((a, b) => a.on.localeCompare(b.on));
}

/** Where the round stands: reached once any channel delivered it. */
function roundStatus(round: ProcessRound) {
  const statuses = new Set(round.channels.map((channel) => channel.status));
  if (statuses.has("delivered")) return "delivered";
  if (statuses.has("sent")) return "sent";
  if (statuses.has("pending-dispatch")) return "pending-dispatch";
  return "not-delivered";
}

const PROCESS_TONE: Record<ReturnType<typeof roundStatus>, ThreadTone> = {
  delivered: "success",
  sent: "info",
  "pending-dispatch": "warning",
  "not-delivered": "warning",
};

function filingTone(status: FilingStatus): ThreadTone {
  if (status === "accepted") return "success";
  if (status === "rejected") return "destructive";
  return "info";
}

function applicationTone(status: ApplicationStatus): ThreadTone {
  return status === "sent-back" ? "warning" : "success";
}

/** Who each filer is on the case, by person id. */
function filerRoles(record: CaseRecord): Map<string, string> {
  try {
    return new Map(applicationsFile(record).people.map((person) => [person.id, person.role]));
  } catch {
    return new Map();
  }
}

/** The catalogue's {complainant/accused/court}, read off the filer's role. */
function filerSide(role: string | undefined): string {
  const words = role?.toLowerCase() ?? "";
  if (words.includes("accused")) return "accused";
  if (words.includes("complainant")) return "complainant";
  return "court";
}

function submissions(record: CaseRecord): Submission[] {
  try {
    return applicationsFile(record).submissions;
  } catch {
    return [];
  }
}

/** The last sitting's own record when the register has it, else the list. */
function lastHearingHref(record: CaseRecord): string {
  try {
    const hearing = record.previousHearingOn
      ? hearingOnDate(hearingsFile(record), record.previousHearingOn)
      : undefined;
    if (hearing) return hearingHref(record.id, hearing.id);
  } catch {
    /* No hearings register for this case: fall through to the list. */
  }
  return caseSectionHref(record.id, "hearings");
}

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

/** "3 July 2026", as the process pack writes its dates, to "2026-07-03". */
function isoDay(text: string): string | null {
  const match = /^(\d{1,2}) ([A-Za-z]+) (\d{4})$/.exec(text.trim());
  if (!match) return null;
  const [, day = "", monthName = "", year = ""] = match;
  const month = MONTHS.indexOf(monthName.toLowerCase());
  if (month < 0) return null;
  return `${year}-${String(month + 1).padStart(2, "0")}-${day.padStart(2, "0")}`;
}

/** One update as a single line: the advocate's lean Case updates. */
export type CaseUpdateLine = {
  id: string;
  /** The update's name from the event catalogue (OVW-19), as a message key or text;
   *  an application or process by its latest event. */
  title: string;
  titleValues?: Record<string, string>;
  /** ISO day: a thread's latest step. */
  on: string;
  /** The category (OVW-09), as the history's type. */
  type: HistoryRow["type"];
  href?: string;
  /** The last order issued on the case, where the list ends (OVW-16). */
  last: boolean;
  /** An order's diary text (OVW-17). Other updates have none. */
  note?: string;
};

/**
 * The same updates as the grouped list, one line each and nothing to open (owner,
 * Dec 10: the grouped list was too crowded for the advocate's Overview). An application
 * or a process reads as its latest event; grouping is
 * optional in the PRD ("can be shown together", OVW-18).
 */
export function caseUpdateLines(rows: HistoryRow[]): CaseUpdateLine[] {
  return rows.map((row) => {
    if (row.kind === "thread") {
      const latest = row.steps.at(-1);
      return {
        id: row.id,
        title: latest?.label ?? row.label,
        ...(latest?.values ? { titleValues: latest.values } : {}),
        on: threadUpdatedOn(row),
        type: row.type,
        href: row.href,
        last: false,
      };
    }
    return {
      id: row.id,
      title: row.label,
      ...(row.labelValues ? { titleValues: row.labelValues } : {}),
      on: row.on,
      type: row.type,
      ...(row.href ? { href: row.href } : {}),
      last: row.kind === "order" && row.last === true,
      ...(row.kind === "order" && row.summary ? { note: row.summary } : {}),
    };
  });
}
