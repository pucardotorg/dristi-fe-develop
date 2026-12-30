import {
  applicationFiledEvent,
  caseFiledEvent,
  cognizanceTakenEvent,
  documentsSubmittedEvent,
  joinedCaseEvent,
  orderIssuedEvent,
  processIssuedEvent,
} from "./event-catalogue";
import { hearingRecords } from "./hearing-record";
import { type CaseSection } from "./sections";
import { formatCaseDate, type CaseRecord } from "./types";

export type CaseTimelineStatus = "past" | "current" | "future";

/**
 * Placeholder vocabulary. The real set has to come from the source system —
 * the workflow steps and CIS event codes that actually emit these events —
 * so nothing here is rendered. It exists to key an event to its origin; the
 * one string a reader sees is `label`.
 */
export type CaseTimelineEventType =
  | "application.submitted"
  | "case.disposed"
  | "case.registered"
  | "document.filed"
  | "hearing.appearance"
  | "hearing.held"
  | "hearing.part-heard"
  | "hearing.plea-recorded"
  | "order.cognizance"
  | "order.hearing-scheduled"
  | "summons.issued";

/** An event is a date plus one string. `ref` is set only where it resolves. */
export type CaseTimelineEvent = {
  id: string;
  type: CaseTimelineEventType;
  label: string;
  ref?: CaseSection;
};

export type CaseTimelineDay = {
  on: string;
  dateLabel: string;
  status: CaseTimelineStatus;
  events: CaseTimelineEvent[];
};

export type CaseTimelineModel = {
  days: CaseTimelineDay[];
};

type DatedEvent = CaseTimelineEvent & { on: string };

const FEATURED_CASE_ID = "c-1001";

/**
 * A complete, clearly identified dummy history for the featured review case.
 * It starts at filing, as the event catalogue does (TME-08), and stops at the
 * case's current evidence stage. Upcoming listings belong on
 * Hearings, not in this history. Other fixture cases only use facts already
 * present on their CaseRecord.
 */
export function caseTimelineModel(record: CaseRecord, now: number): CaseTimelineModel {
  const events = (
    record.id === FEATURED_CASE_ID ? featuredEvents(record) : recordEvents(record)
  ).filter((event) => hasOccurred(event.on, now));
  const grouped = groupByDate(events);
  const currentDate = latestOccurredDate(grouped, now);
  const days = grouped.map((day) => ({
    ...day,
    status:
      new Date(`${day.on}T00:00:00`).getTime() > now
        ? ("future" as const)
        : day.on === currentDate
          ? ("current" as const)
          : ("past" as const),
  }));
  return { days };
}

/**
 * Names come from the PM's event catalogue, as on Overview (TME-04, OVW-19).
 * Hearings held have no catalogue event, so they keep their own wording, as
 * Overview's last hearing does.
 */
function featuredEvents(record: CaseRecord): DatedEvent[] {
  return [
    {
      /* The orders register's order of this date is titled "Application action". */
      id: "hearing-date-order",
      on: "2026-08-10",
      type: "order.hearing-scheduled",
      label: orderIssuedEvent("Application action"),
      ref: "orders-and-notifications",
    },
    {
      id: "pw1-part-heard",
      on: record.previousHearingOn ?? "2026-07-29",
      type: "hearing.part-heard",
      label: "casesTimeline_evidenceOfComplainantPartHeard",
      ref: "hearings",
    },
    {
      id: "complainant-documents-0724",
      on: "2026-07-24",
      type: "document.filed",
      label: documentsSubmittedEvent("complainant"),
      ref: "documents",
    },
    {
      id: "complainant-documents-0722",
      on: "2026-07-22",
      type: "document.filed",
      label: documentsSubmittedEvent("complainant"),
      ref: "documents",
    },
    {
      /* One submission: the chief affidavit and the exhibit index went together. */
      id: "complainant-documents-0720",
      on: "2026-07-20",
      type: "document.filed",
      label: documentsSubmittedEvent("complainant"),
      ref: "documents",
    },
    {
      id: "production-application",
      on: "2026-07-16",
      type: "application.submitted",
      label: applicationFiledEvent("Production of documents"),
      ref: "applications",
    },
    {
      id: "plea-recorded",
      on: "2026-07-01",
      type: "hearing.plea-recorded",
      label: "casesTimeline_pleaRecorded",
      ref: "hearings",
    },
    {
      id: "accused-appearance",
      on: "2026-06-25",
      type: "hearing.appearance",
      label: joinedCaseEvent("Accused", record.parties.accused),
      ref: "hearings",
    },
    {
      id: "summons-issued",
      on: "2026-06-23",
      type: "summons.issued",
      label: processIssuedEvent("Summons"),
      ref: "orders-and-notifications",
    },
    {
      id: "cognizance-order",
      on: "2026-06-23",
      type: "order.cognizance",
      label: cognizanceTakenEvent(),
      ref: "orders-and-notifications",
    },
    {
      id: "case-filed",
      on: record.filedOn,
      type: "case.registered",
      label: caseFiledEvent(),
    },
  ];
}

function recordEvents(record: CaseRecord): DatedEvent[] {
  const events: DatedEvent[] = [
    {
      id: `${record.id}-filed`,
      on: record.filedOn,
      type: "case.registered",
      label: caseFiledEvent(),
    },
  ];

  /* Every hearing on record, named by its purpose, as the case peek lists
     them (owner, Oct 8: History said only "Hearing held"). Without a
     hearings record, the one sitting the case itself knows of. */
  const hearings = hearingRecords(record);
  if (hearings.length > 0) {
    for (const hearing of hearings) {
      events.push({
        id: `${record.id}-hearing-${hearing.id}`,
        on: hearing.on,
        type: "hearing.held",
        label: hearing.purpose,
        ref: "hearings",
      });
    }
  } else if (record.previousHearingOn) {
    events.push({
      id: `${record.id}-latest-hearing`,
      on: record.previousHearingOn,
      type: "hearing.held",
      label: "Hearing held",
      ref: "hearings",
    });
  }

  if (record.disposal) {
    events.push({
      id: `${record.id}-disposed`,
      on: record.disposal.on,
      type: "case.disposed",
      /* The judgment is an order: the catalogue names it as one, as Overview does. */
      label: orderIssuedEvent("Judgment"),
      ref: "orders-and-notifications",
    });
  }

  return events;
}

function groupByDate(events: DatedEvent[]): Omit<CaseTimelineDay, "status">[] {
  const grouped = new Map<string, CaseTimelineEvent[]>();
  for (const event of events) {
    const { on, ...timelineEvent } = event;
    grouped.set(on, [...(grouped.get(on) ?? []), timelineEvent]);
  }

  return [...grouped.entries()]
    .sort(([left], [right]) => right.localeCompare(left))
    .map(([on, dayEvents]) => ({
      on,
      dateLabel: formatCaseDate(on),
      events: dayEvents,
    }));
}

function hasOccurred(on: string, now: number): boolean {
  return new Date(`${on}T00:00:00`).getTime() <= now;
}

function latestOccurredDate(days: Omit<CaseTimelineDay, "status">[], now: number): string | null {
  return days.find((day) => hasOccurred(day.on, now))?.on ?? null;
}
