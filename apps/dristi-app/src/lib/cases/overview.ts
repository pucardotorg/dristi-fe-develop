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
import type { HistoryRow } from "../employee/grouped-case-history";
import { caseUpdates } from "./case-updates";
import {
  hearingOnDate,
  hearingStatusLabel,
  hearingStatusVariant,
  hearingsFile,
  type HearingStatus,
} from "./hearings";
import { taskHref } from "../tasks/routes";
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
import { caseSectionHref } from "./sections";
import { formatCaseDate, type CaseRecord } from "./types";
import { displayName } from "./names";

export type OverviewNextHearing = {
  /** "Today" on the day, the formatted date otherwise, or "No hearing
   *  scheduled" (OVW-04). */
  on: string;
  /** The sitting before this one, carried only while nothing is listed, so
   *  the block still says where the case last stood. */
  last?: { on: string; purpose?: string };
  /** What the matter stands listed for — a clause, not a label. */
  purpose?: string;
  /**
   * The listed date split into the parts a calendar rail shows. Absent when
   * nothing is listed — there is no date to set, and the absence is said in
   * words instead.
   */
  tile?: OverviewDateTile;
  /** How the listing stands — scheduled until the court sits, or whatever the
   *  hearings register already says about that date. */
  status?: OverviewHearingStatus;
};

/** A listing status in the two parts a chip needs. The label and the rung
 *  come from the hearings module, so Overview and Hearings say the same word
 *  in the same colour. */
export type OverviewHearingStatus = {
  label: string;
  variant: ReturnType<typeof hearingStatusVariant>;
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
};

export type CaseOverviewModel = {
  /** Absent once the case is disposed — there is no next date. */
  nextHearing: OverviewNextHearing;
  tasks: OverviewTask[];
  /** What the pending work is owed before, when that is true of all of it.
   *  Null otherwise — see `tasksBeforeHearing`. */
  tasksCaption: string | null;
  /** Case updates down to the last order, grouped (§5.2, `caseUpdates`). */
  updates: HistoryRow[];
};

export function caseOverviewModel(record: CaseRecord, now: number): CaseOverviewModel {
  const extras = peekExtras(record.id);
  return {
    nextHearing: overviewNextHearing(record, now),
    tasks: overviewTasks(record, extras, now),
    tasksCaption: tasksBeforeHearing(record, extras.tasks ?? []),
    updates: caseUpdates(record, extras, now),
  };
}

/**
 * A disposed case has no next date — the outcome is the end of it. A live
 * case with nothing listed still gets the card: the absence is the fact,
 * and it is the one worth acting on.
 */
function overviewNextHearing(record: CaseRecord, now: number): OverviewNextHearing {
  if (record.disposal || !record.nextHearing) {
    return {
      on: "overview_noHearingScheduled",
      last: record.previousHearingOn
        ? {
            on: formatCaseDate(record.previousHearingOn),
            purpose: peekExtras(record.id).lastHearingPurpose,
          }
        : undefined,
    };
  }
  const purpose = record.nextHearing.purpose.trim();
  const status = nextHearingStatus(record, record.nextHearing.on);
  return {
    on: isSameDay(record.nextHearing.on, now) ? "Today" : formatCaseDate(record.nextHearing.on),
    purpose: purpose.length > 0 ? purpose : undefined,
    tile: overviewDateTile(record.nextHearing.on, now),
    /* A next hearing is scheduled by definition, so that chip said nothing
       (owner, Sept 18). Any other listing status still shows. */
    status:
      status === "scheduled"
        ? undefined
        : {
            label: hearingStatusLabel(status),
            variant: hearingStatusVariant(status),
          },
  };
}

/**
 * How the listing stands. A date on the case row means the matter is listed
 * and not yet heard, so "scheduled" is the floor — but the hearings register
 * is the thing that knows if the court has already moved that sitting, so it
 * is asked first. No register for this case is not a reason to say nothing:
 * the date on the row is still a fact.
 */
function nextHearingStatus(record: CaseRecord, on: string): HearingStatus {
  try {
    return hearingOnDate(hearingsFile(record), on)?.status ?? "scheduled";
  } catch {
    return "scheduled";
  }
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
      detail: taskDetail(task),
      /* Anchored to the same date the section caption names, so the rung and
         the caption cannot disagree about which sitting the work is owed
         before. */
      due: dueStatusView(task.dueOn, record.nextHearing?.on, now),
      href: caseSectionHref(record.id, "applications"),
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
