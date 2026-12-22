import type { Address } from "@/lib/filing/types";
import type { idUpload } from "@/lib/join/content";

export type { Address };

/** The ID types the add-your-ID form offers (`idUpload.idTypes`). */
export type OfficialIdType = keyof typeof idUpload.idTypes;

/** The ID on the account: which kind, the file's name, and when it was added. */
export type OfficialId = {
  type: OfficialIdType;
  fileName: string;
  addedOn: string;
};

export type AdvocateRequestStatus = "pending" | "approved" | "withdrawn";

/**
 * A litigant asking for an advocate profile on the same account (REG-24): the Bar
 * registration number and the Bar Council ID it is checked against (REG-13, REG-14).
 */
export type AdvocateRequest = {
  barNumber: string;
  barIdFileName: string;
  sentOn: string;
  status: AdvocateRequestStatus;
  decidedOn?: string;
};

export type ApprovalChangeStatus = "pending" | "approved" | "withdrawn";

/**
 * One request to the court for the details it approved the advocate on: the name, from
 * the Bar register (REG-18), and the Bar registration number with its Bar Council ID card
 * (REG-13, REG-14). They go together, never one by one (design review, 2026-11-20); only
 * what changes is set.
 */
export type AccountDetailsChange = {
  id: string;
  name?: string;
  barNumber?: string;
  /** A new Bar Council ID card; required with a new number. */
  barIdFileName?: string;
  sentOn: string;
  status: ApprovalChangeStatus;
  decidedOn?: string;
};

/** The Bar details the court last approved, when a change replaced the original ones. */
export type BarDetails = {
  barNumber: string;
  barIdFileName: string;
  approvedOn: string;
};

/** A DSC read from the token on this computer, as Settings keeps it. */
export type DscCertificate = {
  holder: string;
  issuer: string;
  serial: string;
  validTo: string;
  addedOn: string;
};

export type ProblemTopic =
  "signing-in" | "filing" | "payments" | "hearings" | "documents" | "other";

export type ProblemReport = {
  reference: string;
  topic: ProblemTopic;
  caseNumber: string;
  details: string;
  sentOn: string;
};

/**
 * What a citizen account keeps in its Settings. The name is not here: the shell already
 * holds it (`ACCOUNT_NAME_KEY`), and Settings writes it there so the rail follows.
 */
export type CitizenAccountSettings = {
  /** A mobile number changed in Settings, 10 digits; otherwise the one signed in with. */
  mobile?: string;
  email?: string;
  address?: Address;
  officialId?: OfficialId;
  passwordSetOn?: string;
  dsc?: DscCertificate;
  advocateRequest?: AdvocateRequest;
  changes: readonly AccountDetailsChange[];
  barDetails?: BarDetails;
  smsUpdates: boolean;
  emailUpdates: boolean;
  reports: readonly ProblemReport[];
};

/**
 * An advocate's office the signed-in person works in, and the access that advocate gave
 * (office-management PRD: a person can be in several offices, OFC-09; one kind of access
 * each, OFC-24).
 */
export type OfficeMembership = {
  advocateName: string;
  /** All of the advocate's cases, now and later, or only the ones picked. */
  access: "all" | "specific";
  /** Specific cases only: how many. */
  caseCount?: number;
  /** When they were added, `YYYY-MM-DD`. */
  since: string;
};
