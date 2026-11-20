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

/**
 * What an advocate changes only through the court: the name, which comes from the Bar
 * register (REG-18), and the Bar details the profile was approved on (REG-13, REG-14).
 */
export type ApprovalChangeKind = "name" | "bar-number" | "bar-id";

export type ApprovalChangeStatus = "pending" | "approved" | "withdrawn";

export type ApprovalChange = {
  id: string;
  kind: ApprovalChangeKind;
  /** The new name or Bar registration number; empty for a new ID card alone. */
  value: string;
  /** The Bar Council ID sent with a Bar details change. */
  fileName?: string;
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
  /** The advocate profile's address (Account Creation Q-4 leaves its collection open). */
  chamberAddress?: Address;
  officialId?: OfficialId;
  passwordSetOn?: string;
  dsc?: DscCertificate;
  advocateRequest?: AdvocateRequest;
  changes: readonly ApprovalChange[];
  barDetails?: BarDetails;
  smsUpdates: boolean;
  emailUpdates: boolean;
  reports: readonly ProblemReport[];
};
