/**
 * Domain model for the court-registry scrutiny workbench (`/employee/scrutiny`).
 *
 * The shapes are named here so the fixtures are typed data and the screens stay pure
 * rendering. Nothing in this file knows about React, the design system, or a route —
 * keep it that way, so the same model can sit behind a real API later without the
 * screens noticing.
 */

import type { CaseTypeCode } from "@/lib/cases/case-type";
import type { CaseDocumentKind } from "@/lib/employee/case-review";

/* ── the case bundle ─────────────────────────────────────────────────────── */

/**
 * Where a bundle page comes from.
 *
 * - `generated` / `scan` render legible React facsimiles (`generated-pages.tsx`) — these
 *   exist only for the one hand-authored case, whose bundle is worth reading in full.
 * - `image` is an uploaded scan under `/public`.
 * - `facsimile` is the illegible SVG page the rest of the court side already draws
 *   (`page-facsimile.tsx`): the shape of a document, never its words. Every *derived*
 *   filing's bundle is drawn this way, because a legible page for a case we are only
 *   standing in for would be fabricating a court record — the one thing a demo must not
 *   do (`document-scroller.tsx`).
 * - `video` is an oath recording (`SCR-14`), played in place. It is not a page of the
 *   complaint PDF — a video cannot be printed (e-filing handover §18.2) — so it sits after
 *   the pages, and only where the state asks for an oath.
 */
export type BundleDocKind = "generated" | "scan" | "image" | "facsimile" | "video";

export interface BundleDoc {
  id: string;
  /** As printed on the page label and in the index rail. */
  name: string;
  kind: BundleDocKind;
  /** Only for `kind: "image"` — a URL under `/public`, never inline base64. */
  src?: string;
  /** Only for `kind: "facsimile"` — which illegible page shape to draw. */
  sheet?: CaseDocumentKind;
  /** Only for `kind: "video"` — the stored recording, when this browser holds it. */
  fileId?: string;
  /** Only for `kind: "video"` — seconds, as recorded. */
  durationSeconds?: number | null;
  /** 1-based position in the complaint-PDF reading order. */
  no: number;
  /**
   * Only for `kind: "generated"` from the backend — the 1-based page of the complaint PDF
   * this entry is (Complaint, Affidavit …), so the viewer renders that page.
   */
  page?: number;
  /** Uploaded scans that are illegible enough to worry about. */
  poorScan?: boolean;
}

/** `[left, top, width, height]`, each a percentage of the page box. */
export type Rect = readonly [number, number, number, number];

/* ── filed information ───────────────────────────────────────────────────── */

export interface Field {
  id: string;
  label: string;
  /** What the advocate filed. Empty string for rows that are only a document. */
  value: string;
  /** Long prose (prayer, condonation reason) reads as body, not as a datum. */
  long?: boolean;
  /**
   * A cheque number, an IFSC, a bar registration — read character by character and
   * transcribed, so the value is set as an identifier. Amounts and dates are not.
   * (`ident`, not `id`: `id` above is this row's own key.)
   */
  ident?: boolean;
  /** A long unbroken number that may split across lines where the column is narrow. */
  breaks?: boolean;

  /** Bundle doc this value was read from, plus the region it was read at. */
  doc?: string;
  region?: Rect;
  /** A thumbnail of the source doc belongs on the row (ID proof). */
  thumb?: string;
  /** This row IS a document in the Evidence › Documents group. */
  docrow?: string;
  /** This row is a recording (an oath): selecting it plays this bundle doc (`SCR-14`). */
  video?: string;
  /** A standing fact about the row, said under its value — not a machine reading. */
  note?: string;

  /** AI read a different value here than the one filed. */
  docread?: string;
  /** ...and the filer dismissed that warning at filing time. */
  skipped?: boolean;
  /** AI could not read the value at all. */
  ocrfail?: boolean;
  failnote?: string;
  /** No document exists to verify this against — said plainly, not hidden. */
  nodoc?: string;
  /**
   * When `false`, this field cannot be flagged (it is auto-computed and the advocate has no
   * way to correct it directly). The flag button is hidden. Absent means flaggable.
   */
  flaggable?: boolean;
  /**
   * AI searched the bundle and found no document carrying this value — "Not in any
   * document". Unlike `nodoc`, saying so takes reading the documents, so it needs AI on.
   */
  unfound?: string;
  /** Standing caution about the upload behind this row. */
  scannote?: string;
  /** Where in the document the value sits, when that is not obvious. */
  srcnote?: string;
}

/** A field, flattened with the group and section it belongs to. */
export interface FlatField extends Field {
  group: string;
  section: string;
  sectionId: string;
}

export interface FieldGroupDef {
  id: string;
  icon: GroupIcon;
  title: string;
  fields: Field[];
}

export interface SectionDef {
  id: string;
  num: string;
  title: string;
  groups: FieldGroupDef[];
}

export type GroupIcon =
  "user" | "userSearch" | "scale" | "cheque" | "memo" | "mail" | "pin" | "doc" | "pen" | "wallet";

/* ── what the officer raises ─────────────────────────────────────────────── */

/**
 * One raised item against one field: it says what is wrong, and the advocate fixes it.
 * The officer does not propose a value — the advocate enters the correct one.
 *
 * An item is a permission grant, and it grants only what it names: a field item unlocks
 * that value, a document-row item unlocks re-upload of that document. The two pointers
 * below are what let one defect be raised as both without either item pretending to be
 * the other.
 */
export interface Flag {
  /** Structured reason, only for document rows (Blurry / Wrong document / …). */
  reason: string | null;
  comment: string | null;
  /** Field item → the document row raised with it. */
  linkedTo?: string | null;
  /** Document item → the field it was raised from. */
  linkedFrom?: string | null;
}

/** The document-row item being written alongside a field item, before either is saved. */
export interface LinkedDoc {
  /** Field id of the document row in Evidence › Documents. */
  rowId: string;
  /** Bundle doc id that row represents. */
  docId: string;
  reason: string | null;
  note: string;
}

/** The in-progress state of the composer, before it is saved as a `Flag`. */
export interface Draft {
  /** Contents of the note box. */
  text: string;
  reason: string | null;
  /** The linked document item this save will write alongside the field item. */
  linked: LinkedDoc | null;
}

export type FlagMap = Record<string, Flag>;

/* ── persisting a flag (the write path) ───────────────────────────────────── */

/**
 * A document issue raised alongside a field flag — the composer's "Save both". The
 * backend drafts a linked document flag with the field flag in one call (the request's
 * document-issue field on the flags endpoint).
 */
export interface FlagDocumentIssue {
  /** The bundle document's id. */
  documentId: string;
  /** A structured reason (`DOC_REASONS`), or `null` when only a note was given. */
  reason: string | null;
  note: string;
}

/** What one flag draft says, as the screen knows it — the repository maps it to the API. */
export interface FlagDraft {
  /** A filed value (`field`) or a bundle document (`document`). */
  target: "field" | "document";
  /** The field's id (= its backend `ref`) for a field, or the document's id for a document. */
  ref: string;
  /** The note for the advocate. Required for a field; a document may carry a reason instead. */
  note: string;
  /** A structured reason — only for a `document` target. */
  reason: string | null;
  /** A document issue saved together with a field flag; `null` otherwise. */
  documentIssue: FlagDocumentIssue | null;
}

/** A change to a draft flag's note or reason (`PATCH /scrutiny/{id}/flags/{flagId}`). */
export interface FlagEdit {
  note?: string;
  reason?: string | null;
}

/** A flag already drafted on the server, keyed by the screen id (field or Documents row). */
export interface SavedFlag {
  /** The backend flag id, so an edit or a withdrawal names the right flag. */
  flagId: string;
  flag: Flag;
}

export type SavedFlagMap = Record<string, SavedFlag>;

/* ── the queue ───────────────────────────────────────────────────────────── */

/** Who currently holds the ball. This is what the queue tabs segment by. */
export type Ball = "registry" | "advocate" | "closed";

export interface Filing {
  no: string;
  /**
   * The case's backend id (a UUID), the key the detail endpoint is looked up by — the
   * row's link uses it, since `no` may be a filing number. Empty in the sandbox, where a
   * filing is found by `no`.
   */
  caseId?: string;
  parties: string;
  type: string;
  /** The case type's code. Absent means Section 138. */
  caseType?: CaseTypeCode;
  stage: string;
  ball: Ball;
  reason: string;
  advocate: string;
  /** Officer holding it, or "—" when unclaimed. */
  who: string;
  /** Days the filing has been waiting on whoever holds it. */
  days: number;
  /** Claimed by the signed-in officer. */
  self?: boolean;
}

export type QueueOwner = "anyone" | "me" | "unclaimed";

/* ── case history ────────────────────────────────────────────────────────── */

/** One item that travelled in a send-back, and what became of it. */
export interface HistoryItem {
  /** Field id, so clicking navigates back into the work. */
  ref: string;
  what: string;
  was: string;
  status: string;
  /** Still unresolved after the round trip. */
  open?: boolean;
}

export interface HistoryEvent {
  status: "past" | "current" | "future";
  title: string;
  meta: string;
  /**
   * The part of the line that only AI could have produced — "Filer skipped an AI
   * warning". Shown after `meta` with AI on; without AI the event never had it.
   */
  aiNote?: string;
  items?: HistoryItem[];
}

/* ── the round that came back ────────────────────────────────────────────── */

/**
 * How the advocate answered one returned item — the advocate side's `Resolution.how`
 * (`lib/tasks/types.ts`), so the two ends of the round trip speak one vocabulary.
 *
 * `kept` is the advocate leaving the filed value as it was. That side now asks why
 * (`Resolution.reason`); a keep answered before it did carries none, and the card says
 * so rather than calling it "contested".
 */
export type ReturnAnswer = "edited" | "kept" | "replaced";

/** One item the officer sent back, and what came back for it. */
export interface ReturnedItem {
  /** The row it was raised on — a value row, or a document row in Evidence › Documents. */
  fieldId: string;
  /** The backend flag id from the previous round — needed to call `raise-again`. Absent in
   *  the sandbox, which has no flag ids for carried items. */
  flagId?: string;
  /** The officer's note, as sent. The whole instruction. */
  note: string;
  /** The value (or file) as scrutiny saw it when it went back. Now is the row's own value. */
  was: string;
  answer: ReturnAnswer;
  /** `kept` only: the advocate's reason the filed value is right, as written. */
  reason?: string;
  /** "9 Jun 2026" — when the advocate answered it. */
  answered: string;
  /**
   * Set on a date the backend marked because an earlier date in the chain was flagged: the row
   * of that source date. Such an item is shown for reading only and cannot be raised again.
   */
  chainedFrom?: string;
}

/**
 * The last send-back and its answers — what a re-scrutiny is for.
 *
 * Only these items can differ from what the officer last saw: the advocate's correction
 * screen locks every field that was not flagged (`correction-screen.tsx`, D3). So this
 * list is the whole of "what changed", not a sample of it.
 */
export interface ReturnRound {
  /** The round now being scrutinised (2 for the first resubmission). */
  round: number;
  sentBack: string;
  sentBackBy: string;
  resubmitted: string;
  resubmittedBy: string;
  items: ReturnedItem[];
  /**
   * Dates the backend marked down the chain from a flagged date, with what the advocate
   * entered. Kept apart from `items`: the officer did not raise them, so they are not counted
   * as errors marked or gated on.
   */
  chained?: ReturnedItem[];
}

/* ── one case, assembled ─────────────────────────────────────────────────── */

/** The party names and provenance line the case bar prints. */
export interface CaseParty {
  complainant: string;
  accused: string;
  /** "Submitted 4 Jul 2026" — the provenance line under the title. */
  submitted: string;
  advocate: string;
}

/**
 * Everything one filing's workbench reads, in one object.
 *
 * The workbench used to import each of these from a module-level constant, which is why
 * only the single hand-authored case could open. Assembled per filing instead — the one
 * authored case returns its rich, hand-built content; every other filing returns content
 * derived from its queue row (`case.ts`) — the workbench is handed this and renders the
 * same regardless of which it got. Threaded through the tree by `ScrutinyCaseProvider`
 * rather than prop-drilled, since nine components below read from it.
 */
/** A courtroom the officer may assign when forwarding or registering (`NamedSerializer`). */
export type Courtroom = { id: string; name: string };

export interface ScrutinyCase {
  filing: Filing;
  party: CaseParty;
  sections: SectionDef[];
  allFields: FlatField[];
  fieldById: Record<string, FlatField>;
  bundle: BundleDoc[];
  docById: Record<string, BundleDoc>;
  /** Bundle doc id → the Evidence › Documents row that represents it. */
  docRow: Record<string, string>;
  /** The officer's standing checklist — cheque-shaped or civil, per the matter. */
  checks: string[];
  history: HistoryEvent[];
  historySummary: string;
  historyRound: number;
  /** The send-back this filing came back from, or `null` on a first scrutiny. */
  returned: ReturnRound | null;
  /**
   * The case's optimistic-lock version, sent back as `If-Match` when the officer sends the
   * case back (the backend refuses a stale one). `null` in the sandbox, which does not
   * version — the send-back then carries no `If-Match`, and the sandbox does not check one.
   */
  workflowVersion?: number | null;
  /**
   * Flags already drafted on this round (the backend's `flags.draft`), so reopening the
   * workbench shows what the officer has not yet sent. Empty or absent on a case with no
   * draft flags; the sandbox seeds it from its in-browser draft store.
   */
  savedFlags?: SavedFlagMap;
  /**
   * Courtrooms available for forward/register decisions (`courtrooms` in the detail).
   * Empty for sandbox cases. Where the establishment has exactly one courtroom the officer
   * does not need to choose — it is passed automatically.
   */
  courtrooms?: Courtroom[];
  /** The courtroom last chosen for this case, pre-filled by the backend (`courtroom`). */
  prefillCourtroom?: Courtroom | null;
}

/**
 * The two lookups the pure state transitions need to resolve an id.
 *
 * Passed in rather than imported so `use-scrutiny-state.ts` and `field.ts` stay pure
 * functions of one case's data — the workbench builds this once from its `ScrutinyCase`,
 * and the unit tests pass the authored case's own maps.
 */
export interface ScrutinyLookups {
  fieldById: Record<string, FlatField>;
  docRow: Record<string, string>;
}
