/**
 * The settings contract: every read and write its screens may do.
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

import type { RegistrationDocument } from "../types";

export interface SettingsRepository {
  /**
   * The bar ID the signed-in advocate or clerk sent with their registration, or null
   * when there is none (a litigant, or a registration without one).
   */
  getRegistrationDocument(): Promise<RegistrationDocument | null>;

  /**
   * Wipe the sandbox's data ("Reset sandbox data", shown only in the sandbox).
   * Sandbox-only: `http.ts` need not implement it.
   */
  clear(): Promise<void>;
}
