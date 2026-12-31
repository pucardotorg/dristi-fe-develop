/**
 * The court-settings contract: every read and write its screens may do.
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

import type { CourtAccountSettings } from "@/lib/employee/court-account-settings";

export interface CourtSettingsRepository {
  /** The signed-in court login's Settings; the empty defaults for one that saved none. */
  getSettings(): Promise<CourtAccountSettings>;

  /** Replace the signed-in court login's Settings with these. */
  saveSettings(settings: CourtAccountSettings): Promise<void>;

  /**
   * The courtroom the login with this username chose to sign in to, or null for none.
   * Read on the sign-in screen, before anyone is signed in, so it names the username.
   */
  getSignInCourtroom(username: string): Promise<string | null>;

  /**
   * Whether this is the signed-in login's current password: true, or false for a wrong
   * one. Change password checks it before asking for the new one (stakeholder review C4).
   */
  checkCurrentPassword(password: string): Promise<boolean>;

  /**
   * Whose Settings the sandbox answers with: the login behind the seat picked in Court
   * settings. The backend knows who is asking.
   * Sandbox-only: `http.ts` need not implement it.
   */
  viewAs(username: string): Promise<void>;

  /**
   * Wipe the sandbox's data ("Reset sandbox data", shown only in the sandbox).
   * Sandbox-only: `http.ts` need not implement it.
   */
  clear(): Promise<void>;
}
