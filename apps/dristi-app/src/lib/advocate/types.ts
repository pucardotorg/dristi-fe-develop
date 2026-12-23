/**
 * What the advocate's Home shows: app shapes, not backend shapes. The repository
 * (`data/repository.ts`) answers in these.
 */

import type { DayKey, PrepTask } from "./prepared-ahead";

export type TaskKind = "pay" | "sign" | "file" | "review" | "hearing";

export type HomeTask = PrepTask & {
  kind: TaskKind;
  /** The task's own verb, as Take action words it. */
  verb: string;
  /** The same task in the tasks feature: how Home sees that it was finished there. */
  taskId?: string;
  bookmarked?: boolean;
  /** The hearing it holds up today (`isBlocking` + `hearingAt`). */
  blocks?: { item: number; court: string };
  /** Someone prepared it for you, or asked you (`prepared.by/at`, `review`). */
  waiting?: { by: string; how: "prepared" | "raised"; since: string };
};

export type HomeDay = {
  today: DayKey;
  now: number;
  tasks: HomeTask[];
  /** Hearings listed per day, today first, with how many of them are on bookmarked cases. */
  hearings: Record<DayKey, { count: number; bookmarked: number }>;
};

/* ── Your hearings today ──────────────────────────────────────────────── */

export type HearingMine = {
  item: number;
  bookmarked?: boolean;
  /** Tasks still open for this hearing. Shown red: do them before the item is called. */
  pending?: number;
};

export type CourtHearings = {
  court: string;
  /** The item being heard now; 0 when the court has not sat yet. */
  now: number;
  /** The list's size (its last item number). */
  last: number;
  mine: HearingMine[];
  /** The court has finished its list for the day (risen). Needs a feed signal; demo only for now. */
  finished?: boolean;
};

/** Your hearings today: the courts where you have items today, and on the next sitting day. */
export type HearingsToday = {
  courts: CourtHearings[];
  /** The next working day's courts, shown once today's lists are done. */
  nextCourts: CourtHearings[];
};
