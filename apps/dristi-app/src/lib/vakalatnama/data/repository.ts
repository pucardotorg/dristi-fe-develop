/**
 * The vakalatnama contract: every read and write its screens may do.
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

import type { FiledCase } from "../registries";
import type { Vakalatnama } from "../types";

export interface VakalatnamaRepository {
  /** Every vakalatnama the signed-in person can see. */
  listVakalatnamas(): Promise<Vakalatnama[]>;
  /** Save one vakalatnama, new or changed. Returns it as stored. */
  putVakalatnama(record: Vakalatnama): Promise<Vakalatnama>;
  /** Delete one vakalatnama by id. Deleting one that isn't there is not an error. */
  deleteVakalatnama(id: string): Promise<void>;
  /** The filed cases the litigant is already a party to, for the scope step's search. */
  listFiledCases(): Promise<FiledCase[]>;
  /**
   * Wipe the sandbox's data ("Reset sandbox data", shown only in the sandbox).
   * Sandbox-only: `http.ts` need not implement it.
   */
  clear(): Promise<void>;
}
