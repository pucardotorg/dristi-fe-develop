/**
 * Data contract for the scrutiny queue.
 *
 * Shared by both teams and only grows: add methods, never rename or remove one that
 * `http.ts` already implements. The sandbox (`sandbox.ts`) answers from the demo
 * fixtures; engineering's `http.ts` answers from the backend (`GET /scrutiny/cases/`).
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
  /** The officer's work queue for one tab (`GET /scrutiny/cases/`). */
  listQueue(params: ScrutinyQueueParams): Promise<ScrutinyQueuePage>;

  /**
   * One filing's review workbench (`GET /scrutiny/cases/{case_id}/`), or `null` when no case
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
   * The file behind an uploaded (`SCAN`) bundle document
   * (`GET /cases/{case_id}/case-documents/{case_document_id}/stream/`), for the bundle
   * viewer to show. `caseDocumentId` is the bundle doc's `id`.
   */
  openDocument(caseId: string, caseDocumentId: string): Promise<Blob>;

  /**
   * The case's generated complaint PDF (`GET /cases/{case_id}/complaint-pdf`), whose pages
   * are the `GENERATED` bundle documents (Complaint, Affidavit …). The viewer renders the
   * page each bundle entry names.
   */
  getComplaintPdf(caseId: string): Promise<Blob>;

  /**
   * Take the case's open scrutiny round (`POST /scrutiny/cases/{case_id}/start`): records the
   * signed-in officer as holding it. Idempotent — calling it again changes nothing — so the
   * screen may call it once before the first flag without tracking whether it already has.
   */
  startScrutiny(caseId: string): Promise<void>;

  /**
   * Draft one flag on the open round (`POST /scrutiny/cases/{case_id}/flags/`): the officer says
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

  /** Change a draft flag's note or reason (`PATCH /scrutiny/cases/{case_id}/flags/{flagId}`). */
  editFlag(caseId: string, flagId: string, input: FlagEdit): Promise<void>;

  /** Withdraw a draft flag (`DELETE /scrutiny/cases/{case_id}/flags/{flagId}`). */
  withdrawFlag(caseId: string, flagId: string): Promise<void>;

  /**
   * Raise every draft flag and send the case back to the filer to correct
   * (`POST /scrutiny/cases/{case_id}/send-back`). `expectedVersion` is the detail's
   * `workflowVersion`, sent as `If-Match`; a stale one is refused (the detail must be
   * reloaded). `null` sends no `If-Match` (the sandbox, which does not version).
   */
  sendBack(caseId: string, expectedVersion: number | null): Promise<void>;

  /**
   * Forward the case to the Case registerer (`POST /scrutiny/cases/{case_id}/forward`).
   * Open draft flags travel with it — forwarding does not clear them. `registrationType`
   * is the state's chosen type code (empty string where there is only one type).
   * `courtroomId` is required by the backend; `null` only where the sandbox skips it.
   * `expectedVersion` is sent as `If-Match`; a stale one is refused.
   */
  forward(
    caseId: string,
    expectedVersion: number | null,
    registrationType: string,
    courtroomId: string | null,
  ): Promise<void>;

  /**
   * Register the case at Scrutiny, skipping the Registration stage (`SCR-11/12`)
   * (`POST /scrutiny/cases/{case_id}/register/`). Same payload and `If-Match` semantics as
   * `forward`; a stale version is refused with `StaleVersionError`.
   */
  register(
    caseId: string,
    expectedVersion: number | null,
    registrationType: string,
    courtroomId: string | null,
  ): Promise<void>;

  /**
   * Mark a carried flag as being raised again in the current round
   * (`POST /scrutiny/cases/{case_id}/flags/{flag_id}/raise-again/`). Called when the
   * officer clicks "Raise again" on a returned item. The composer opens immediately;
   * the returned `SavedFlagMap` is merged into `flagIds` so the subsequent save
   * generates an edit, not a duplicate create. `note` seeds the flag with the previous
   * comment; a failure surfaces as an `actionError` toast.
   */
  raiseAgain(caseId: string, flagId: string, note?: string): Promise<SavedFlagMap>;
}

/**
 * Thrown by `sendBack` and `forward` when the case's optimistic-lock version is stale —
 * the case moved under the officer since the detail was read.
 */
export class StaleVersionError extends Error {
  constructor() {
    super("The case was updated by someone else — reload before retrying.");
    this.name = "StaleVersionError";
  }
}

export function isStaleVersionError(error: unknown): error is StaleVersionError {
  return error instanceof StaleVersionError;
}

/** Thrown by the flag writes and `startScrutiny` when the case has no open scrutiny round. */
export class NoOpenRoundError extends Error {
  constructor() {
    super("This case has no open scrutiny round.");
    this.name = "NoOpenRoundError";
  }
}

export function isNoOpenRoundError(error: unknown): error is NoOpenRoundError {
  return error instanceof NoOpenRoundError;
}
