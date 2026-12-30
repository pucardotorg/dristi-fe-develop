/**
 * Data contract for the summons document (`/summons`).
 *
 * Shared by both teams and only grows: add methods, never rename or remove one that
 * `http.ts` already implements. The sandbox (`sandbox.ts`) answers every method from
 * the demo case; engineering's `http.ts` answers them from the backend as it is
 * connected. `index.ts` picks one by `NEXT_PUBLIC_DATA_SOURCE`.
 */

import type { SummonsFacts } from "../content";

export interface SummonsRepository {
  /** The case facts printed on the summons a link points to. The page has no summons
   *  id yet, so the token is optional; the sandbox has one summons. */
  getSummons(token?: string): Promise<SummonsFacts>;
}
