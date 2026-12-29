/**
 * Domain types for the registration queue — the stage after scrutiny, before the case
 * is taken on the register.
 *
 * These types map what `RegistrationRowSerializer` and `RegistrationDetailSerializer`
 * return from the backend. The sandbox answers the same contract from the REGISTER_QUEUE
 * fixture in `../register-cases.ts`.
 */

import type { CourtCounsel } from "@/lib/employee/hearings";

/** One complaint in the registration queue (maps `RegistrationRowSerializer`). */
export type RegistrationQueueRow = {
  /** Backend case UUID — the key the detail endpoint uses. */
  id: string;
  filingNumber: string;
  /** "Complainant v. Accused" — the backend's `case_name`. */
  caseName: string;
  advocates: CourtCounsel[];
  daysSinceSubmitted: number;
  allowedActions: string[];
};

export type RegistrationPerson = { id: string; name: string };

export type RegistrationRound = {
  id: string;
  stage: string;
  number: number;
  startedBy: RegistrationPerson | null;
  decision: string | null;
  decidedBy: RegistrationPerson | null;
  decidedAt: string | null;
  itemCount: number;
};

export type RegistrationScrutiny = {
  clearedBy: RegistrationPerson | null;
  roundCount: number;
  daysTaken: number;
  rounds: RegistrationRound[];
};

export type RegistrationTimelineStep = {
  /** The backend step key from `get_registration_timeline` (e.g. "CHEQUE_DATED"). */
  key: string;
  /** Human label for the step, resolved from `TIMELINE_STEP_LABELS`. */
  label: string;
  /** Which cheque the step belongs to, 0-based; absent for a step of the case as a whole. */
  chequeIndex?: number;
  /** Which demand notice the step belongs to, 0-based: a notice is tied to no cheque. */
  noticeIndex?: number;
  /** The day the step closed, "YYYY-MM-DD", or "" when the filing has no such date. */
  date: string;
  /** The statutory qualifier the backend computed under the step, or "". */
  qualifier: string;
  /** The step is outside its statutory window. */
  warning: boolean;
};

/**
 * Human labels for the registration timeline step keys. The backend's
 * `get_registration_timeline` emits bare keys; the queue, like the fixtures it replaces,
 * carries the reader's words for each one in the data layer.
 */
export const TIMELINE_STEP_LABELS: Record<string, string> = {
  CHEQUE_DATED: "Cheque dated",
  PRESENTED: "Cheque presented",
  RETURNED: "Cheque returned",
  NOTICE_SENT: "Demand notice sent",
  NOTICE_SERVED: "Demand notice served",
  CAUSE_OF_ACTION: "Cause of action arose",
  COMPLAINT_FILED: "Complaint filed",
  SCRUTINY: "Entered scrutiny",
  WAITING: "Scrutiny cleared",
};

export type RegistrationCourtroom = { id: string; name: string };

/** A complainant or an accused as the synopsis names them (efiling `SYN-1/2`). */
export type RegistrationParty = {
  /** `INDIVIDUAL` or `INSTITUTION`. */
  type: string;
  /** A person's own name, or an institution's. */
  name: string | null;
};

/** An accused; an institution lists the persons responsible for it (`SYN-2a`). */
export type RegistrationAccused = RegistrationParty & {
  personsResponsible: Array<{ name: string | null; designation: string | null }>;
};

/** A demand notice as the synopsis states it (`SYN-14…21`): tied to no cheque. */
export type RegistrationNotice = {
  dispatchedOn: string | null;
  mode: string | null;
  /** The mode of service as the filer saw it. */
  modeLabel: string | null;
  trackingNumber: string | null;
  delivered: boolean | null;
  /** Only when delivered. */
  deliveredOn: string | null;
  /** Whether the accused replied; only when delivered. */
  replied: boolean | null;
  /** Only when not delivered. */
  returnedOn: string | null;
  nonDeliveryReason: string | null;
  nonDeliveryReasonLabel: string | null;
};

/** App-layer shape for the registration summary (parties + cheques + cause + prayer). */
export type RegistrationSummary = {
  parties: Record<string, unknown>;
  /** Every complainant and accused, in filing order; absent from an older backend. */
  partyList?: { complainants: RegistrationParty[]; accused: RegistrationAccused[] };
  cheques: Array<{
    amount: string | null;
    number: string | null;
    /** Date on the cheque (`SYN-4`). */
    chequeDate?: string | null;
    drawnOn: { bank: string | null; branch: string | null; accountNumber?: string | null };
    dishonour: {
      presentedOn: string | null;
      returnReason: string | null;
      /** The return reason as the filer saw it. */
      returnReasonLabel?: string | null;
      /** Date on the return memo (`SYN-11`). */
      returnedOn?: string | null;
    };
    /** @deprecated the notices are `demandNotices`, tied to no cheque. Empty from a newer backend. */
    demandNotice: {
      mode: string | null;
      trackingNumber: string | null;
      replied: unknown;
    };
  }>;
  /** The demand notices, each once; absent from an older backend. */
  demandNotices?: RegistrationNotice[];
  causeOfAction: {
    /** When the cause of action arose (`SYN-22`). */
    aroseOn?: string | null;
    jurisdiction: {
      bankBranch: string | null;
      policeStation: string | null;
      /** Whose branch grounds jurisdiction: `COMPLAINANT` or `ACCUSED`. */
      branchOf?: string | null;
    };
    otherComplaintsPending: unknown;
    /** The court and case number of each other complaint pending (`SYN-25`). */
    otherComplaints?: Array<{ court: string | null; caseNumber: string | null }>;
  };
  prayer: { finalRelief: string | null; interimRelief: string | null };
};

/** Full case detail for the registration screen (maps `RegistrationDetailSerializer`). */
export type RegistrationDetail = {
  caseId: string;
  filingNumber: string;
  /** "Complainant v. Accused" string from the backend. */
  parties: string;
  submittedAt: string;
  advocates: CourtCounsel[];
  summary: RegistrationSummary;
  scrutiny: RegistrationScrutiny;
  timeline: RegistrationTimelineStep[];
  courtroom: RegistrationCourtroom | null;
  courtrooms: RegistrationCourtroom[];
  registrationType: string;
  registrationTypes: string[];
  allowedActions: string[];
  workflowVersion: number | null;
};

/** Payload for the Register action (`POST /registration/{case_id}/register/`). */
export type RegisterOptions = {
  courtroomId: string | null;
  registrationType: string;
};

/** One field row in a case file section. */
export type RegistrationFileField = {
  id: string;
  label: string;
  /** Plain-text value, or "" when not provided. */
  value: string;
  /** The bundle document the value was read from. */
  sourceDocumentId?: string;
};

/** A named group of fields within a case file section. */
export type RegistrationFileGroup = {
  id: string;
  title: string;
  fields: RegistrationFileField[];
};

/** A labelled section of the case file, containing one or more groups. */
export type RegistrationFileSection = {
  id: string;
  title: string;
  groups: RegistrationFileGroup[];
};

/** One document in the case bundle. */
export type RegistrationFileDoc = {
  id: string;
  name: string;
  no: number;
  /** A page of the complaint PDF rather than an upload; its `id` is "". */
  generated?: boolean;
  /** The page of the complaint PDF a generated document starts on. */
  page?: number;
};

/**
 * The case file for a complaint in the registration queue — the same view the scrutiny
 * officer built, read-only for the registerer.
 */
export type RegistrationCaseFile = {
  sections: RegistrationFileSection[];
  bundle: RegistrationFileDoc[];
};
