/**
 * Process the court has issued — summons, notices, warrants, proclamations and
 * attachments — as screens show it. App shapes, not backend shapes: `data/http.ts` maps
 * the backend's records onto these.
 *
 * `process.md` v14.10 and product's replies of 26 Nov are the sources: Kerala's launch
 * channels only (A5, A13), no Recall (A1), signing never sends (A3).
 */

import type { CaseTypeCode } from "@/lib/cases/case-type";

/** The instrument. The words are the case register's own. */
export type ProcessTypeId =
  "notice" | "summons" | "warrant" | "proclamation" | "attachment" | "custom";

/**
 * A notice's kind: a field of the order item that issued it (process.md §3.1), shown
 * where processes are listed (`TPL-04`) and choosing its template (`TPL-01`).
 */
export type NoticeKind = "section-223" | "dca";

/**
 * How the process goes out. Kerala at launch (process.md §13.1): Email, e-Post and NSTEP
 * are post-launch, and Police (iCOPS) stands in for NSTEP.
 */
export type ProcessChannelId = "rpad" | "police-rpad" | "by-hand" | "sms" | "police-icops";

/**
 * Where a process stands.
 *
 * - `waiting`: issued, still waiting on the party's envelope and/or the process fee,
 *   which may arrive in either order (§10.1).
 * - `to-sign`: both done; waiting on the signer.
 * - `signed`: signed and still in the court, waiting to be posted, handed over,
 *   published or sent electronically. Signing never sends (A3).
 * - `errored`: an electronic send failed before it left (`DSP-11`).
 * - `sent`: out with its channel.
 * - `closed`: the outcome is in, reported by the channel or recorded by the court.
 * - `expired`: its hearing passed before it went out (`EXP-02`). Nothing more is done.
 */
export type ProcessStatus =
  "waiting" | "to-sign" | "signed" | "errored" | "sent" | "closed" | "expired";

/** What came back (`DSP-08`). `reason` only when not delivered or not executed (`DSP-09`). */
export type ProcessOutcome = {
  delivered: boolean;
  /** ISO day it came back. */
  on: string;
  reason?: string;
  comment?: string;
  /** The supporting file's name. The sandbox keeps the name only. */
  fileName?: string;
  /** Who recorded it, or the channel that reported it. */
  recordedBy: string;
};

export type CourtProcess = {
  id: string;
  caseNumber: string;
  /** Section 138 or Section 25 PSS Act. Absent means Section 138; the backend sends none yet. */
  caseType?: CaseTypeCode;
  /** "Complainant vs. Accused". */
  caseName: string;
  type: ProcessTypeId;
  channel: ProcessChannelId;
  status: ProcessStatus;
  /** The person the process is addressed to or executed against. */
  recipient: string;
  /**
   * The party directed to take steps: pays the fee and hands in the envelope (§3.1,
   * `PRC-07`). Worked out from the recipient: for the accused, the complainant (`AUT-02`).
   */
  stepsBy: string;
  /** Notices only: which notice (an order item field). */
  noticeKind?: NoticeKind;
  /** Where the channel takes it: an address, a mobile number or a police station. */
  destination: string;
  /** ISO day of the hearing the process is returnable for. */
  hearingDate: string;
  /** ISO day of the order that issued it. */
  issuedOn: string;
  /** The party's envelope has not reached the court yet. RPAD and Police (RPAD) only. */
  envelopeDue?: boolean;
  /** The process fee is not paid yet. Absent in states that charge none. */
  feeDue?: boolean;
  feePaidOn?: string;
  signedOn?: string;
  /** ISO day it left the court: posted, handed over, published or sent. */
  sentOn?: string;
  /** Why the last electronic send failed, and when. Only while `errored`. */
  sendError?: { reason: string; on: string };
  expiredOn?: string;
  /** Present exactly when `closed`. */
  outcome?: ProcessOutcome;
};

/** One cover's answer in the return form. */
export type ProcessReturn = {
  id: string;
  delivered: boolean;
  /** ISO day it came back. */
  returnedOn: string;
  reason?: string;
  comment?: string;
  fileName?: string;
};

/**
 * Reasons a return can be negative (`DSP-09`, process.md §13.2): one list for warrants,
 * one for every other type. Each is a message key in the sandbox, or the backend's text.
 */
export type ProcessReturnReasons = {
  warrant: string[];
  other: string[];
};

/** What an electronic send did: which went out and which failed again. */
export type ProcessSendResult = {
  sent: string[];
  failed: string[];
};
