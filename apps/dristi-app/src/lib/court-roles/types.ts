/**
 * What the court sign-in and the courtroom picker speak — independent of whether the
 * backend (`data/http.ts`) or the sandbox (`data/sandbox.ts`) answers. Backend field
 * names (`user_id`, `mobile_number`) stop at `http.ts`; everything above sees these.
 *
 * The model is `GET /court-roles/me/` (dristi-be spec 0029 §9.2): the signed-in court
 * user's establishments, the courtrooms they are assigned to, and the actions they may
 * perform at each. Actions are what the UI gates on — never role names (RLE-08).
 */

/** An effective court action code, e.g. `"scrutiny.flag"`, `"registration.register"`. */
export type CourtActionCode = string;

/** A role the caller holds at a court. Display only — never branch on it (RLE-08). */
export type CourtRoleLabel = {
  code: string;
  name: string;
};

/** A courtroom the caller is assigned to, with what they may do there. */
export type CourtroomAccess = {
  id: string;
  name: string;
  /** For display only. */
  roles: CourtRoleLabel[];
  /** Effective action codes in this courtroom. */
  actions: CourtActionCode[];
};

/** An establishment where the caller acts or is staff of a courtroom. */
export type CourtEstablishment = {
  id: string;
  name: string;
  /** Effective establishment-level action codes. */
  actions: CourtActionCode[];
  /** The courtrooms the caller is explicitly assigned to; empty for an
   *  establishment-wide assignment (then the picker falls back to the establishment). */
  courtrooms: CourtroomAccess[];
};

/** Who the signed-in court user is, and the courts they may work in. */
export type CourtIdentity = {
  /** Display name for the rail; the mobile number when the backend carries no name. */
  name: string;
  /** The 10 national digits signed in with. */
  mobile: string;
  establishments: CourtEstablishment[];
};
