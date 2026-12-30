/**
 * Case-file Overview — three regions: where the case sits in time, what is
 * still owed, and what recently happened. Applications live on their own
 * tab; a pending task is the door into that section.
 *
 * Peek and Overview answer the same questions but no longer carry the same
 * rows. Peek is a drawer with no page chrome, so it states identity itself.
 * Overview sits under the case header, so identity — number, stage and
 * substage, counsel, cheque amount, filing date — is the header's job and
 * repeating it here was the redundancy this model dropped.
 */
import { pendingOrderHref, pendingOrdersHref } from "@/lib/employee/pending-orders";
import {
  applicationsFile,
  isDecidingEffect,
  isOnboardedStatus,
  othersTitle,
  submissionTypeLabel,
  type FilingStatus,
  type Submission,
} from "./applications";
import { submissionSide } from "./application-access";
import {
  applicationDecidedEvent,
  applicationFiledEvent,
  applicationOnboardedEvent,
  caseFiledEvent,
  cognizanceTakenEvent,
  documentsSubmittedEvent,
  isCognizanceOrder,
  objectionFiledEvent,
  orderIssuedEvent,
  type ApplicationDecision,
  type EventCategory,
} from "./event-catalogue";
import {
  hearingOnDate,
  hearingTypeFromCase,
  hearingTypeLabel,
  hearingsFile,
  isHearingHeld,
} from "./hearings";
import { ordersFile } from "./orders";
import { nextWorkingDay } from "../applications/lifecycle";
import { taskHref } from "../tasks/routes";
import type { TaskKind } from "../tasks/types";
import { buildTasks } from "../tasks/sandbox";
import {
  dayStamp,
  dueStatusView,
  formatWeekdayDate,
  isSameDay,
  peekExtras,
  type CasePeekExtras,
  type CaseTask,
  type DueStatusView,
} from "./peek";
import { applicationHref, caseSectionHref, hearingHref, orderHref } from "./sections";
import { formatCaseDate, type CaseRecord } from "./types";
import { displayName } from "./names";
import { objectionTaskLine, objectionTaskTitle, type ObjectionTask } from "./application-record";

export type OverviewNextHearing = {
  /** "Today" on the day, the formatted date otherwise, or "No hearing
   *  scheduled" (OVW-04). */
  on: string;
  /** What the matter stands listed for — a clause, not a label. */
  purpose?: string;
  /**
   * The listed date split into the parts a calendar rail shows. Absent when
   * nothing is listed — there is no date to set, and the absence is said in
   * words instead.
   */
  tile?: OverviewDateTile;
};

/**
 * The listed date in the parts a calendar face sets it in: the day numeral on
 * its own line, the weekday and the month beneath it. Split in the model
 * rather than in the component because one that takes an ISO string and
 * formats three ways is a component that decides locale, and that decision
 * belongs with the other date formatting in this file.
 *
 * The numeral travels alone again. It was collapsed into a single written-out
 * line when the date last lost its rail; the face is back, and on a two-column
 * face "19 August 2026" is a sentence where the eye wants a numeral.
 *
 * Names are written out — "Wednesday", "August 2026" — rather than clipped to
 * three letters. The column has room for the words, and "Wed · Aug" was two
 * abbreviations doing the work of a date.
 *
 * `full` carries it as one string for the accessible name: a numeral and two
 * lines under it reach a screen reader as three fragments, and the date has to
 * arrive as the date it is.
 */
export type OverviewDateTile = {
  /** For `<time dateTime>`. */
  iso: string;
  /** "Wednesday, 19 August 2026" — the accessible name. */
  full: string;
  /** "19" — the numeral the eye lands on. */
  day: string;
  /** "Wednesday" */
  weekday: string;
  /** "August 2026" */
  monthYear: string;
  /** The sitting is today. */
  today: boolean;
};

export type OverviewTask = {
  id: string;
  title: string;
  /** What the task asks for (sign, pay, file …): picks its icon, from the one
   *  table the Pending tasks page uses. Set where the task is made, never
   *  guessed from its words. */
  kind?: TaskKind;
  /** Who holds the task, or the standing direction. Absent when neither is
   *  known — see `taskDetail`. */
  detail?: string;
  /** The deadline in the two parts the row renders, already ranked against
   *  the next sitting. Resolved here rather than in the row — see
   *  `dueStatusView`. Absent for a task the court set no date on. */
  due?: DueStatusView;
  /** Where Respond goes: the task's own workflow on the Pending tasks page
   *  when it has one (OVW-14), otherwise the related tab. */
  respondHref?: string;
  /** Where the row goes when it names no action: the whole row is the link
   *  then, and Applications is the tab that owns most pending filings. */
  href: string;
  /** The verb, when the task names one. A row with an action is not itself
   *  a link — the button is the affordance, because an anchor inside an
   *  anchor is neither valid markup nor reachable by keyboard. */
  action?: { label: string; href: string };
  /** The case's own task behind the row, for the window its verb opens over the page. */
  source?: CaseTask;
  /** The deadline as a day (YYYY-MM-DD), so rows from different sources keep
   *  one due-date order. */
  dueOn?: string;
  /** A File objection task (ALC-12): Respond opens the objection form against
   *  this application, over the page. */
  objectTo?: string;
};

/** The event catalogue's category (OVW-09). Process and Parties have no event
 *  source on this screen yet. */
export type OverviewUpdateCategory = EventCategory;

export type OverviewUpdate = {
  id: string;
  /** The event's name in the catalogue, braces filled in (OVW-19). */
  title: string;
  category: OverviewUpdateCategory;
  date: string;
  href: string;
  /** Happened-only: today is current, everything else is past. */
  status: "past" | "current";
};

export type CaseOverviewModel = {
  /** Absent once the case is disposed — there is no next date. */
  nextHearing: OverviewNextHearing;
  tasks: OverviewTask[];
  /** What the pending work is owed before, when that is true of all of it.
   *  Null otherwise — see `tasksBeforeHearing`. */
  tasksCaption: string | null;
  updates: OverviewUpdate[];
};

/** A pulse, not a register — the owning tab holds the rest. */
const UPDATE_LIMIT = 3;

export function caseOverviewModel(record: CaseRecord, now: number): CaseOverviewModel {
  const extras = peekExtras(record.id);
  return {
    nextHearing: overviewNextHearing(record, now),
    tasks: overviewTasks(record, extras, now),
    tasksCaption: tasksBeforeHearing(record, extras.tasks ?? []),
    updates: overviewUpdates(record, extras, now),
  };
}

/**
 * A disposed case has no next date — the outcome is the end of it. A live
 * case with nothing listed still gets the card, saying only "No hearing
 * scheduled" (OVW-04). The next hearing shows its date and purpose only: its
 * status and the last sitting are dropped (OVW-02, dropped-ideas).
 */
function overviewNextHearing(record: CaseRecord, now: number): OverviewNextHearing {
  if (record.disposal || !record.nextHearing) {
    return { on: "overview_noHearingScheduled" };
  }
  const purpose = record.nextHearing.purpose.trim();
  return {
    on: isSameDay(record.nextHearing.on, now) ? "Today" : formatCaseDate(record.nextHearing.on),
    purpose: purpose.length > 0 ? purpose : undefined,
    tile: overviewDateTile(record.nextHearing.on, now),
  };
}

/**
 * Built off `dayStamp` rather than the raw ISO string, so a stored timestamp
 * cannot roll the face onto the previous day in a west-of-UTC render — the
 * same guard `formatWeekdayDate` already applies. All three faces are
 * formatted off that one local-midnight value rather than through
 * `formatCaseDate`, which parses the bare string and would reintroduce the
 * roll this guards against.
 */
function overviewDateTile(iso: string, now: number): OverviewDateTile {
  const stamp = dayStamp(iso);
  const on = new Date(`${stamp}T00:00:00`);
  return {
    iso: stamp,
    full: formatWeekdayDate(iso),
    day: on.toLocaleDateString("en-IN", { day: "numeric" }),
    weekday: on.toLocaleDateString("en-IN", { weekday: "long" }),
    monthYear: on.toLocaleDateString("en-IN", {
      month: "long",
      year: "numeric",
    }),
    today: isSameDay(iso, now),
  };
}

/**
 * Soonest first — the list is a queue, and fixtures are not ordered.
 *
 * Most pending work is a filing, so a row with no named verb opens
 * Applications. A process fee row used to anchor into Service of process
 * instead, on the grounds that the card held its detail. It no longer does:
 * that card is about the accused, and the only fee task pointing at it was
 * for a witness summons — an anchor to a card that is not on the page. The
 * row takes the ordinary destination.
 *
 * A named action goes to the section the task names. Sending every action
 * to Applications made "Upload affidavit" open the tab that does not hold
 * documents, which is a button that lies about where it lands.
 */
function overviewTasks(record: CaseRecord, extras: CasePeekExtras, now: number): OverviewTask[] {
  const authored: OverviewTask[] = (extras.tasks ?? [])
    .slice()
    .sort((a, b) => a.dueOn.localeCompare(b.dueOn))
    .map((task) => ({
      id: task.id,
      title: task.title,
      kind: task.kind,
      detail: taskDetail(task),
      /* Anchored to the same date the section caption names, so the rung and
         the caption cannot disagree about which sitting the work is owed
         before. */
      due: dueStatusView(task.dueOn, record.nextHearing?.on, now),
      dueOn: task.dueOn,
      href: caseSectionHref(record.id, "applications"),
      source: task.action ? task : undefined,
      action: task.action
        ? {
            label: task.action.label,
            href: caseSectionHref(record.id, task.action.section),
          }
        : undefined,
    }));
  return [...pendingPageTasks(record, now), ...authored];
}

/**
 * The case's open tasks on the Pending tasks page. The demo matters that page
 * runs on appear here as `tw-<its id>`, so those tasks are the same tasks:
 * Respond opens the task there and enters its real workflow (pay, sign, file,
 * fix). Cases outside that world keep their authored tasks, which have no
 * workflow behind them yet.
 */
const OPEN_TASK_STATUSES = new Set(["open", "draft", "ready"]);
function pendingPageTasks(record: CaseRecord, now: number): OverviewTask[] {
  if (!record.id.startsWith("tw-")) return [];
  const caseId = record.id.slice(3);
  return buildTasks()
    .filter((task) => task.caseId === caseId && OPEN_TASK_STATUSES.has(task.status))
    .map((task) => ({
      id: task.id,
      title: task.title,
      kind: task.kind,
      detail: task.why.event,
      due: task.dueAt ? dueStatusView(task.dueAt, record.nextHearing?.on, now) : undefined,
      href: taskHref(task.id),
      respondHref: taskHref(task.id),
    }));
}

/**
 * Who holds the task, in the words peek already uses for the same object —
 * a second phrasing of one fact is how two screens stop agreeing.
 *
 * Peek ends on the due date when there is neither a direction nor an owner.
 * Here the row states its due status a line above, so that fallback would
 * print the same date twice; the line is dropped instead.
 */
function taskDetail(task: CaseTask): string | undefined {
  if (task.note) return displayName(task.note);
  if (task.assignedTo && task.markedOn) {
    return `Assigned to ${displayName(task.assignedTo)} · marked ${formatCaseDate(task.markedOn)}`;
  }
  return undefined;
}

/**
 * The tasks card sits beside the next hearing and the two have never
 * acknowledged each other, though on most cases the work is owed *for* that
 * date. Said once at the section, it is context; said on every row it would
 * be three more dates to read.
 *
 * Only when it holds for every task. A caption that is right about two rows
 * out of three teaches the reader to distrust the third, which is exactly
 * the row that falls after the hearing.
 */
function tasksBeforeHearing(record: CaseRecord, tasks: CaseTask[]): string | null {
  const on = record.nextHearing?.on;
  if (!on || tasks.length === 0) return null;
  const hearingDay = dayStamp(on);
  const allBefore = tasks.every((task) => dayStamp(task.dueOn) <= hearingDay);
  return allBefore ? `Before the hearing on ${formatCaseDate(on)}` : null;
}

type UpdateKind = "hearing" | "order" | "application" | "document" | "filing";

type RawUpdate = {
  id: string;
  kind: UpdateKind;
  on: string;
  title: string;
  href: string;
};

/**
 * Newest first, capped. Only facts that already happened — in-flight
 * filings stay on Applications / Pending tasks. Dates are clipped to
 * the complaint window so a featured dummy pack from another story
 * cannot leak into this case.
 */
function overviewUpdates(
  record: CaseRecord,
  extras: CasePeekExtras,
  now: number,
): OverviewUpdate[] {
  const today = dayStamp(now);
  const filedOn = dayStamp(record.filedOn);
  const raw: RawUpdate[] = [
    {
      id: `${record.id}-filed`,
      kind: "filing",
      on: filedOn,
      title: caseFiledEvent(),
      href: caseSectionHref(record.id, "case-file"),
    },
  ];

  if (record.previousHearingOn && inComplaintWindow(record.previousHearingOn, filedOn, today)) {
    raw.push({
      id: `${record.id}-last-hearing`,
      kind: "hearing",
      on: dayStamp(record.previousHearingOn),
      title:
        extras.lastHearingPurpose ??
        record.substage ??
        hearingTypeLabel(hearingTypeFromCase(record)),
      href: lastHearingHref(record),
    });
  }

  if (record.disposal && inComplaintWindow(record.disposal.on, filedOn, today)) {
    raw.push({
      id: `${record.id}-disposal`,
      kind: "order",
      on: dayStamp(record.disposal.on),
      /* The judgment is an order: the catalogue names it as one. */
      title: orderIssuedEvent("Judgment"),
      href: caseSectionHref(record.id, "orders-and-notifications"),
    });
  }

  for (const application of extras.applications ?? []) {
    if (!inComplaintWindow(application.filedOn, filedOn, today)) continue;
    raw.push({
      id: application.id,
      kind: "application",
      on: dayStamp(application.filedOn),
      title: applicationFiledEvent(application.title),
      href: registeredApplicationHref(record, application.title),
    });
  }

  collectRegisterUpdates(record, filedOn, today, raw);

  const seen = new Set<string>();
  return raw
    .filter((item) => {
      const key = `${item.kind}:${item.on}:${item.title.toLowerCase()}`;
      if (seen.has(key) || seen.has(item.id)) return false;
      seen.add(key);
      seen.add(item.id);
      return true;
    })
    .sort((a, b) => {
      const byDate = b.on.localeCompare(a.on);
      if (byDate !== 0) return byDate;
      const byKind = updateKindRank(b.kind) - updateKindRank(a.kind);
      return byKind !== 0 ? byKind : b.id.localeCompare(a.id);
    })
    .slice(0, UPDATE_LIMIT)
    .map((item) => ({
      id: item.id,
      title: item.title,
      category: updateCategory(item.kind),
      date: formatCaseDate(item.on),
      href: item.href,
      status: dayStamp(item.on) === today ? "current" : "past",
    }));
}

/** The application's own record when the register holds one by that title. */
function registeredApplicationHref(record: CaseRecord, title: string): string {
  try {
    const match = applicationsFile(record).submissions.find(
      (item) => item.title.trim().toLowerCase() === title.trim().toLowerCase(),
    );
    if (match) return applicationHref(record.id, match.id);
  } catch {
    /* No applications register for this case: fall through to the tab. */
  }
  return caseSectionHref(record.id, "applications");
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

function collectRegisterUpdates(
  record: CaseRecord,
  filedOn: string,
  today: string,
  raw: RawUpdate[],
) {
  const lastHearingDay = record.previousHearingOn ? dayStamp(record.previousHearingOn) : null;
  const disposalDay = record.disposal ? dayStamp(record.disposal.on) : null;

  try {
    for (const hearing of hearingsFile(record).hearings) {
      if (!isHearingHeld(hearing)) continue;
      if (!inComplaintWindow(hearing.on, filedOn, today)) continue;
      if (lastHearingDay && dayStamp(hearing.on) === lastHearingDay) continue;
      raw.push({
        id: hearing.id,
        kind: "hearing",
        on: dayStamp(hearing.on),
        title: hearingTypeLabel(hearing.type),
        href: hearingHref(record.id, hearing.id),
      });
    }
  } catch {
    // Featured last sitting is already on the record when the pack disagrees.
  }

  for (const order of ordersFile(record).orders) {
    if (order.status !== "published") continue;
    if (!inComplaintWindow(order.issuedOn, filedOn, today)) continue;
    if (disposalDay && dayStamp(order.issuedOn) === disposalDay) continue;
    raw.push({
      id: order.id,
      kind: "order",
      on: dayStamp(order.issuedOn),
      title: isCognizanceOrder(order.title)
        ? cognizanceTakenEvent()
        : orderIssuedEvent(order.title),
      /* Opens over Overview, so closing it leaves the reader there (Nov 30). */
      href: orderHref(record.id, order.id, "overview"),
    });
  }

  /* No note on a submission row. `Submission.request` is the prayer in plain
     words, and the register deliberately keeps it off the record dialog
     because a paraphrase placed near the operative text invites reliance on
     the paraphrase (see `applications.ts`). A three-row pulse is further from
     the filed document than that dialog is, not closer, so the reasoning
     applies harder here. It is also not a business entry, so it could not
     travel under the one term this disclosure uses. */
  const file = applicationsFile(record);
  const people = new Map(file.people.map((person) => [person.id, person]));
  for (const submission of file.submissions) {
    if (!submissionOccurred(submission.status)) continue;
    for (const event of submissionEvents(submission, file.submissions, people)) {
      if (!inComplaintWindow(event.on, filedOn, today)) continue;
      raw.push({
        id: event.id,
        kind: submission.kind === "document" ? "document" : "application",
        on: dayStamp(event.on),
        title: event.title,
        href: applicationHref(record.id, submission.id),
      });
    }
  }
}

type SubmissionEvent = { id: string; on: string; title: string };

/** The catalogue's {type}: the type's name, or a Generic filing's own title,
 *  the way the Applications register names it. */
function eventTypeName(submission: Submission): string {
  return othersTitle(submission) ?? submissionTypeLabel(submission.type);
}

const DECISION_FOR_STATUS: Partial<Record<FilingStatus, ApplicationDecision>> = {
  accepted: "Accepted",
  rejected: "Rejected",
  dismissed: "Dismissed",
};

/**
 * Every catalogue event one filing has raised so far, each on its own date:
 * an application is filed, then onboarded, then decided, and each of those is
 * an update of its own (the catalogue is append-only). An objection and a
 * document submission raise one event each.
 */
function submissionEvents(
  submission: Submission,
  all: Submission[],
  people: Parameters<typeof submissionSide>[1],
): SubmissionEvent[] {
  const filedOn = submission.submittedOn ?? submission.addedOn;
  if (submission.kind === "document") {
    return [
      {
        id: submission.id,
        on: filedOn,
        title: documentsSubmittedEvent(submissionSide(submission, people)),
      },
    ];
  }
  if (submission.type === "objection") {
    const target = all.find((item) => item.id === submission.objectionToId);
    return [
      {
        id: submission.id,
        on: filedOn,
        title: objectionFiledEvent(
          target ? eventTypeName(target) : submissionTypeLabel(submission.type),
          target?.applicationNumber,
        ),
      },
    ];
  }

  const type = eventTypeName(submission);
  const events: SubmissionEvent[] = [
    { id: `${submission.id}-filed`, on: filedOn, title: applicationFiledEvent(type) },
  ];
  if (submission.onboardedOn) {
    events.push({
      id: `${submission.id}-onboarded`,
      on: submission.onboardedOn,
      title: applicationOnboardedEvent(type),
    });
  }
  const decision = DECISION_FOR_STATUS[submission.status];
  if (decision) {
    /* Dated by the deciding order when the record holds its date. */
    const decidedOn =
      submission.orders?.find((step) => isDecidingEffect(step.effect))?.date ??
      submission.decisionOn ??
      submission.onboardedOn ??
      filedOn;
    events.push({
      id: `${submission.id}-decided`,
      on: decidedOn,
      title: applicationDecidedEvent(type, submission.applicationNumber, decision),
    });
  }
  return events;
}

/**
 * A filing both sides may see. The overview has no viewer, so it lists only
 * what the Application Lifecycle PRD shows everyone: an application the court
 * has onboarded (ALC-17 hides it from the other side until then; a dismissed
 * one never gets there), and a submission nobody decides (an objection, an
 * affidavit, a memo). The filer's own not-yet-onboarded filings stay on the
 * Applications tab, which knows who is looking.
 */
function submissionOccurred(status: FilingStatus): boolean {
  return isOnboardedStatus(status) || status === "submitted";
}

function inComplaintWindow(on: string, filedOn: string, today: string): boolean {
  const day = dayStamp(on);
  return day >= filedOn && day <= today;
}

/** Same-day: the sitting outranks a filing; an order outranks a submission. */
function updateKindRank(kind: UpdateKind): number {
  switch (kind) {
    case "hearing":
      return 4;
    case "order":
      return 3;
    case "application":
    case "document":
      return 2;
    case "filing":
      return 1;
  }
}

function updateCategory(kind: UpdateKind): OverviewUpdateCategory {
  switch (kind) {
    case "hearing":
      return "Hearing";
    case "order":
      return "Orders";
    case "application":
    case "document":
      return "Applications and documents";
    case "filing":
      return "Filing";
  }
}

/**
 * The court's own open tasks on this case (OVW-11), each with its due date (OVW-13),
 * read off the case's registers rather than one demo pair shown on every case (PRD
 * check, Dec 10):
 *
 * - **Review application** for each application waiting to be onboarded, due the next
 *   working day after it was filed (ALC-03).
 * - **Decide application** for each onboarded one waiting for a decision, due on its
 *   decision date (ALC-21, ALC-09).
 * - **Sign the order** for each order drafted and waiting for a signature. The order
 *   carries no due date, so the task shows none.
 *
 * Titles are message keys; the detail names the application or order. Soonest due
 * first, undated last.
 */
export function courtOverviewTasks(record: CaseRecord, now: number): OverviewTask[] {
  const hearingOn = record.nextHearing?.on;
  const dated: { task: OverviewTask; dueOn: string }[] = [];
  const undated: OverviewTask[] = [];

  let submissions: ReturnType<typeof applicationsFile>["submissions"] = [];
  try {
    submissions = applicationsFile(record).submissions;
  } catch {
    /* No applications register: no application tasks. */
  }
  for (const submission of submissions) {
    const review = submission.status === "pending-review";
    if (!review && submission.status !== "pending-decision") continue;
    const dueOn = review
      ? nextWorkingDay(dayStamp(submission.submittedOn ?? submission.addedOn))
      : submission.decisionOn;
    const task: OverviewTask = {
      id: `court-${review ? "review" : "decide"}-${submission.id}`,
      /* Reviewing and deciding an application are both the court weighing
         what was asked. */
      kind: "review",
      title: review ? "caseOverview_reviewApplication" : "caseOverview_decideApplication",
      detail: submission.title,
      href: applicationHref(record.id, submission.id),
    };
    if (dueOn) dated.push({ task: { ...task, due: dueStatusView(dueOn, hearingOn, now) }, dueOn });
    else undated.push(task);
  }

  for (const order of ordersFile(record).orders) {
    if (order.status !== "pending-signature") continue;
    undated.push({
      id: `court-sign-${order.id}`,
      kind: "sign",
      title: "caseOverview_signTheOrder",
      detail: order.title,
      /* That order's own page, where it is signed (ORD-06). */
      href: order.pendingOrderKey
        ? pendingOrderHref(order.pendingOrderKey)
        : pendingOrdersHref("awaiting-signature"),
    });
  }

  dated.sort((a, b) => a.dueOn.localeCompare(b.dueOn));
  return [...dated.map((item) => item.task), ...undated];
}

/**
 * File objection tasks join the case's Take action card (ALC-12: "a File
 * objection task is raised" on the other party), in due-date order with the
 * rest, so the soonest deadline comes first without being pinned. They left
 * the Applications tab's Needs attention, which APP-05 keeps to drafts,
 * pending signature and pending payment (owner, 2026-12-16).
 *
 * A case the Pending tasks page runs on (`tw-…`) already gets its File
 * objection tasks from that page, so none are added here twice.
 */
export function withObjectionTasks(
  tasks: OverviewTask[],
  objections: ObjectionTask[],
  record: CaseRecord,
  now: number,
): OverviewTask[] {
  if (objections.length === 0 || record.id.startsWith("tw-")) return tasks;
  const rows: OverviewTask[] = objections.map((task) => ({
    id: `objection-${task.application.id}`,
    title: objectionTaskTitle(task),
    kind: "file",
    detail: objectionTaskLine(task),
    due: dueStatusView(task.dueOn, record.nextHearing?.on, now),
    dueOn: task.dueOn,
    href: caseSectionHref(record.id, "applications"),
    /* A litigant is reminded, not tasked: their advocate files it. */
    objectTo: task.canFile ? task.application.id : undefined,
  }));
  const last = "9999-12-31";
  return [...tasks, ...rows]
    .map((task, index) => ({ task, index }))
    .sort((a, b) => (a.task.dueOn ?? last).localeCompare(b.task.dueOn ?? last) || a.index - b.index)
    .map((item) => item.task);
}
