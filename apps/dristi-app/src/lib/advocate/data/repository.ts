/**
 * The advocate contract: every read and write its screens may do.
 *
 * Two implementations answer it: the sandbox in the browser (`./indexeddb.ts`, design)
 * and the backend (`./http.ts`, engineering, filled in as endpoints arrive);
 * `./index.ts` picks one by `NEXT_PUBLIC_DATA_SOURCE`, and screens do not change.
 *
 * Shared by both teams and only grows: add methods (each with a one-line comment on what
 * it returns) and optional fields; never rename or remove one that `http.ts` already
 * implements (the type check fails if you do). No method takes the signed-in person's
 * id: the backend knows who is asking.
 */

import type { Case, Task } from "@/lib/tasks/types";

import type { HearingsToday, HomeDay } from "../types";

export interface AdvocateRepository {
  /** The signed-in advocate's day for Home: "now", their tasks, and hearings per working day. */
  getHomeDay(): Promise<HomeDay>;
  /**
   * The full task and case behind a Home to-do, by the to-do's id, as Take action holds
   * them; both are then in the tasks feature's own lists. Null when the to-do no longer exists.
   */
  openHomeTask(homeTaskId: string): Promise<{ task: Task; case: Case } | null>;
  /** The courts where the signed-in advocate has items today, and on the next sitting day. */
  getHearingsToday(): Promise<HearingsToday>;
  /** Cases the signed-in advocate joined rather than filed: case id to the day joined (YYYY-MM-DD). */
  listJoinedCases(): Promise<Record<string, string>>;
  /**
   * Wipe the sandbox's data ("Reset sandbox data", shown only in the sandbox).
   * Sandbox-only: `http.ts` need not implement it.
   */
  clear(): Promise<void>;
}
