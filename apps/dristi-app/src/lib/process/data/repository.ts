/**
 * The process contract: every read and write its screens may do.
 *
 * Two implementations answer it: the sandbox in the browser (`./indexeddb.ts`, design)
 * and the backend (`./http.ts`, engineering, filled in as endpoints arrive);
 * `./index.ts` picks one by `NEXT_PUBLIC_DATA_SOURCE`, and screens do not change.
 *
 * Shared by both teams and only grows: add methods (each with a one-line comment on what
 * it returns) and optional fields; never rename or remove one that `http.ts` already
 * implements (the type check fails if you do). No method takes the signed-in person's
 * id: the backend knows who is asking, and what their seat may do.
 */

import type {
  CourtProcess,
  ProcessReturn,
  ProcessReturnReasons,
  ProcessSendResult,
} from "../types";

export interface ProcessRepository {
  /** Every process this court has issued, in any state. */
  listProcesses(): Promise<CourtProcess[]>;
  /** The reasons a return may give for not delivered or not executed (`DSP-09`, §13.2). */
  listReturnReasons(): Promise<ProcessReturnReasons>;
  /** Mark the parties' envelopes received (`STP-02`). Returns the processes as stored. */
  receiveEnvelopes(ids: string[]): Promise<CourtProcess[]>;
  /** Sign processes that are ready. Signing never sends (A3). Returns them as stored. */
  signProcesses(ids: string[]): Promise<CourtProcess[]>;
  /** Mark signed paper posted or handed over. Returns the processes as stored. */
  markSent(ids: string[]): Promise<CourtProcess[]>;
  /** Mark signed proclamations published: sent and executed today (`DSP-10`). */
  publishProcesses(ids: string[]): Promise<CourtProcess[]>;
  /** Send or resend by SMS or iCOPS (`DSP-11`). Returns which went out and which failed. */
  sendProcesses(ids: string[]): Promise<ProcessSendResult>;
  /** A process's document, the PDF users see (`TPL-01`): signed where it has been signed. */
  getProcessDocument(id: string): Promise<Blob>;
  /** Record the returns of paper the court holds (`DSP-08`, `DSP-09`). Returns them as stored. */
  recordReturns(entries: ProcessReturn[]): Promise<CourtProcess[]>;
  /**
   * Wipe the sandbox's data ("Reset sandbox data", shown only in the sandbox).
   * Sandbox-only: `http.ts` need not implement it.
   */
  clear(): Promise<void>;
}
