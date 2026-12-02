/**
 * Data contract for the scrutiny queue.
 *
 * Shared by both teams and only grows: add methods, never rename or remove one that
 * `http.ts` already implements. The sandbox (`sandbox.ts`) answers from the demo
 * fixtures; engineering's `http.ts` answers from the backend (`GET /scrutiny/`).
 * `index.ts` picks one by `NEXT_PUBLIC_DATA_SOURCE`.
 *
 * The queue is filtered by the backend on three axes — the tab (who holds the ball),
 * who has claimed it, and free-text search — so those are the method's parameters. The
 * stage/case-type column filters, the sort and the pagination stay on the screen, over
 * the rows this returns.
 */

import type { Ball, Filing, QueueOwner } from "../types";

export type ScrutinyQueueParams = {
  /** The tab: who currently holds the filing. */
  tab: Ball;
  /** Whose filings: anyone, the signed-in officer's (`me`), or unclaimed. */
  claimed: QueueOwner;
  /** Free text over filing number, parties and advocate. */
  search: string;
};

export type ScrutinyQueuePage = {
  /** The filings on `tab`, after `claimed` and `search`. */
  rows: Filing[];
  /** How many filings sit in each tab, for the tab badges. Reflects `claimed`/`search`,
   *  as the backend returns the counts. */
  counts: Record<Ball, number>;
};

export interface ScrutinyRepository {
  /** The officer's work queue for one tab (`GET /scrutiny/`). */
  listQueue(params: ScrutinyQueueParams): Promise<ScrutinyQueuePage>;
}
