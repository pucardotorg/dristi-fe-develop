/**
 * The advocate Home dashboard: the rules its cards read.
 *
 * Home answers its questions in a fixed order (owner, 2026-11-13 to 11-16):
 *   ① Where you need to be    one line per court sitting today
 *   ② Must do today           overdue · due today · due tomorrow
 *   ③ Waiting on you          someone prepared it or asked; bookmarked first, then longest wait
 *   ⑤ Coming up               hearings and tasks due, per working day
 * (④, Updates on your cases, is out: owner, 2026-12-07.)
 *
 * Every task lives once, in the day's `tasks`. ② and ⑤'s task bars read that one set, so their
 * numbers cannot disagree. A task dated by tomorrow belongs to ②; otherwise, if someone is
 * waiting on it, to ③ (an item shows once). The demo day is `home-demo.ts`, read only by the
 * sandbox.
 */

import {
  addDays,
  dayOf,
  isWorkingDay,
  MON_TO_SAT,
  nextWorkingDay,
  toWorkingDay,
  type CourtCalendar,
  type DayKey,
} from "./prepared-ahead";
import type { MessageKey } from "@/i18n/messages";
import type { HomeDay, HomeTask } from "./types";

export const HOME_CALENDAR: CourtCalendar = MON_TO_SAT;

/* ── Time ─────────────────────────────────────────────────────────────── */

/** n working days from `day` (negative: before). */
export function workingDaysFrom(cal: CourtCalendar, day: DayKey, n: number): DayKey {
  let d = day;
  for (let i = 0; i < Math.abs(n); i++) {
    d = addDays(d, n > 0 ? 1 : -1);
    while (!isWorkingDay(cal, d)) d = addDays(d, n > 0 ? 1 : -1);
  }
  return d;
}

/* ── Rules the cards read ─────────────────────────────────────────────── */

const isOpen = (t: HomeTask) =>
  !t.completions?.length || t.completions.at(-1)!.type !== "completed";

/** Open and still owed on `today`: an expired task has closed for good (§8 of the insights spec). */
const isOwed = (cal: CourtCalendar, t: HomeTask, today: DayKey) =>
  isOpen(t) && !(t.expiresOn && toWorkingDay(cal, t.expiresOn) <= today);

export type MustDoGroup = {
  key: "overdue" | "today" | "tomorrow";
  /** The heading's message key; `labelValues` fills it ("Due {day}"). */
  label: MessageKey;
  labelValues?: { day: string };
  tasks: HomeTask[];
};

/** ② Must do today: overdue, due today, due the next working day. Blockers first, then by due date. */
export function mustDo(cal: CourtCalendar, tasks: HomeTask[], today: DayKey): MustDoGroup[] {
  const next = nextWorkingDay(cal, today);
  const open = tasks.filter((t) => isOwed(cal, t, today) && t.dueOn);
  const due = (t: HomeTask) => toWorkingDay(cal, t.dueOn!);
  const order = (a: HomeTask, b: HomeTask) =>
    Number(Boolean(b.blocks)) - Number(Boolean(a.blocks)) ||
    due(a).localeCompare(due(b)) ||
    a.id.localeCompare(b.id);
  return [
    {
      key: "overdue" as const,
      label: "homeDashboard_overdue",
      tasks: open.filter((t) => due(t) < today).sort(order),
    },
    {
      key: "today" as const,
      label: "homeDashboard_dueToday",
      tasks: open.filter((t) => due(t) === today).sort(order),
    },
    {
      key: "tomorrow" as const,
      ...(next === addDays(today, 1)
        ? { label: "homeDashboard_dueTomorrow" as const }
        : { label: "homeDashboard_dueDay" as const, labelValues: { day: shortDay(next) } }),
      tasks: open.filter((t) => due(t) === next).sort(order),
    },
  ];
}

/** ③ Waiting on you: someone waits, and it is not already in ②. Bookmarked first, then longest wait. */
export function waitingOnYou(cal: CourtCalendar, tasks: HomeTask[], today: DayKey): HomeTask[] {
  const next = nextWorkingDay(cal, today);
  return tasks
    .filter(
      (t) => isOwed(cal, t, today) && t.waiting && !(t.dueOn && toWorkingDay(cal, t.dueOn) <= next),
    )
    .sort(
      (a, b) =>
        Number(Boolean(b.bookmarked)) - Number(Boolean(a.bookmarked)) ||
        a.waiting!.since.localeCompare(b.waiting!.since) ||
        a.id.localeCompare(b.id),
    );
}

export type WeekDay = { day: DayKey; hearings: number; bookmarked: number; tasks: number };

/** ⑤ Coming up: today and the next six working days. Tasks due counts open tasks due that day. */
export function comingUp(cal: CourtCalendar, day: HomeDay, count = 7): WeekDay[] {
  const out: WeekDay[] = [];
  let d = day.today;
  for (let i = 0; i < count; i++) {
    const h = day.hearings[d] ?? { count: 0, bookmarked: 0 };
    const tasks = day.tasks.filter(
      (t) => isOwed(cal, t, day.today) && t.dueOn && toWorkingDay(cal, t.dueOn) === d,
    ).length;
    out.push({ day: d, hearings: h.count, bookmarked: h.bookmarked, tasks });
    d = nextWorkingDay(cal, d);
  }
  return out;
}

/* ── Words ────────────────────────────────────────────────────────────── */

const short = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  day: "numeric",
  timeZone: "UTC",
});
const long = new Intl.DateTimeFormat("en-IN", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});
const time = new Intl.DateTimeFormat("en-IN", {
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: "Asia/Kolkata",
});

/** "Mon 16". */
export function shortDay(day: DayKey): string {
  return short.format(new Date(`${day}T00:00:00Z`)).replace(",", "");
}

/** "Monday, 16 November". */
export function longDay(day: DayKey): string {
  const parts = long.formatToParts(new Date(`${day}T00:00:00Z`));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("weekday")}, ${get("day")} ${get("month")}`;
}

/** "9:20 am". */
export function clock(iso: string): string {
  return time
    .format(new Date(iso))
    .replace(/\s?([ap])\.?m\.?/i, (_, x: string) => ` ${x.toLowerCase()}m`);
}

/** "Today, 9:20 am" · "Yesterday, 4:05 pm" · "Sat 14, 1:30 pm", as a message key and its values. */
export function whenOf(
  iso: string,
  today: DayKey,
): { key: MessageKey; values: { time: string; day?: string } } {
  const day = dayOf(iso);
  const time = clock(iso);
  if (day === today) return { key: "homeDashboard_whenToday", values: { time } };
  if (day === addDays(today, -1)) return { key: "homeDashboard_whenYesterday", values: { time } };
  return { key: "homeDashboard_whenDay", values: { day: shortDay(day), time } };
}

/** Whole calendar days between two days. */
export function daysBetween(from: DayKey, to: DayKey): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}
