/**
 * The templates contract: every read and write its screens may do.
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

import type { Template } from "../types";

export interface TemplatesRepository {
  /** Every template the signed-in person can see. */
  listTemplates(): Promise<Template[]>;
  /** Save one template, new or changed. Returns it as stored. */
  putTemplate(record: Template): Promise<Template>;
  /** Delete one template by id. Deleting one that isn't there is not an error. */
  deleteTemplate(id: string): Promise<void>;
  /**
   * Wipe the sandbox's data ("Reset sandbox data", shown only in the sandbox).
   * Sandbox-only: `http.ts` need not implement it.
   */
  clear(): Promise<void>;
}
