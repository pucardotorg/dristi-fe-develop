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

import type {
  Ball,
  Filing,
  FlagDraft,
  FlagEdit,
  FlagRaiseAgain,
  QueueOwner,
  SavedFlagMap,
  ScrutinyCase,
} from "../types";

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

  /**
   * One filing's review workbench (`GET /scrutiny/{case_id}/`), or `null` when no case
   * has that id. `caseId` is the row's `caseId` against the backend, its `no` in the
   * sandbox.
   *
   * The backend has no endpoint to serve a document's content yet (see
   * `docs/product/open-questions.md`), so a backend-built case carries no scan images,
   * read regions or AI annotations — the optional parts of `BundleDoc`/`Field` — and the
   * document viewer shows "preview not available yet" for them. The sandbox returns the
   * full hand-built or derived showcase. Both are the same `ScrutinyCase`, so the
   * workbench renders either without knowing which it got.
   *
   * The result carries `workflowVersion` (for the send-back's `If-Match`) and `savedFlags`
   * (the flags already drafted on the round), so reopening resumes where the officer left.
   */
  getCaseDetail(caseId: string): Promise<ScrutinyCase | null>;

  /**
   * Take the case's open scrutiny round (`POST /scrutiny/{case_id}/start`): records the
   * signed-in officer as holding it. Idempotent — calling it again changes nothing — so the
   * screen may call it once before the first flag without tracking whether it already has.
   */
  startScrutiny(caseId: string): Promise<void>;

  /**
   * Draft one flag on the open round (`POST /scrutiny/{case_id}/flags/`): the officer says
   * what is wrong and the advocate fixes it. A field draft may carry a `documentIssue` to
   * raise the source document in the same act ("Save both"). Nothing reaches the advocate
   * until `sendBack`.
   *
   * Returns **every** flag the draft created, keyed by the screen id it sits on — not only
   * the one the officer named: a field flag on a date also marks the dates downstream of it
   * (the backend's auto-mark), and a document issue adds the document's flag. The screen
   * merges the whole map so its flag count matches what a send-back would raise.
   */
  draftFlag(caseId: string, input: FlagDraft): Promise<SavedFlagMap>;

  /**
   * Raise again an item the previous round sent back
   * (`POST /scrutiny/{case_id}/flags/{flagId}/raise-again/`), where `flagId` is the
   * returned item's flag (`ReturnedItem.flagId`). It becomes a draft on this round, edited
   * and withdrawn like any other. An item the officer leaves alone needs no call: every
   * answered flag not raised again is resolved when the officer sends back, forwards or
   * registers (spec 0024 §4.5).
   *
   * Returns every flag it created, keyed by screen id, as `draftFlag` does: a date raised
   * again also marks its downstream dates again.
   */
  raiseAgain(caseId: string, flagId: string, input: FlagRaiseAgain): Promise<SavedFlagMap>;

  /** Change a draft flag's note or reason (`PATCH /scrutiny/{case_id}/flags/{flagId}`). */
  editFlag(caseId: string, flagId: string, input: FlagEdit): Promise<void>;

  /** Withdraw a draft flag (`DELETE /scrutiny/{case_id}/flags/{flagId}`). */
  withdrawFlag(caseId: string, flagId: string): Promise<void>;

  /**
   * Raise every draft flag and send the case back to the filer to correct
   * (`POST /scrutiny/{case_id}/send-back`). `expectedVersion` is the detail's
   * `workflowVersion`, sent as `If-Match`; a stale one is refused (the detail must be
   * reloaded). `null` sends no `If-Match` (the sandbox, which does not version).
   */
  sendBack(caseId: string, expectedVersion: number | null): Promise<void>;
}
