/**
 * The citizen-settings contract: every read and write its screens may do.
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

import type { CitizenAccountSettings, OfficeMembership } from "../types";

export interface CitizenSettingsRepository {
  /** The signed-in account's Settings; the empty defaults for an account that saved none. */
  getSettings(): Promise<CitizenAccountSettings>;

  /** Replace the signed-in account's Settings with these. */
  saveSettings(settings: CitizenAccountSettings): Promise<void>;

  /** The advocates' offices the signed-in person works in, with the access each gave. */
  listOffices(): Promise<OfficeMembership[]>;

  /**
   * Whose Settings the sandbox answers with: the demo account, the number signed in with,
   * or the demo clerk while "Viewing as" him. The backend knows who is asking.
   * Sandbox-only: `http.ts` need not implement it.
   */
  viewAs(account: string): Promise<void>;

  /**
   * Wipe the sandbox's data ("Reset sandbox data", shown only in the sandbox).
   * Sandbox-only: `http.ts` need not implement it.
   */
  clear(): Promise<void>;
}
