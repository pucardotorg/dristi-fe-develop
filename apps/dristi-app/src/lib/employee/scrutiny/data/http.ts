/**
 * The scrutiny queue against the DRISTI backend (spec 0024 §7.1). Engineering owns this.
 *
 *   listQueue   GET /scrutiny/cases/?tab=&claimed=&search=
 *
 * The backend filters by tab, claimed and search and returns a custom pagination body
 * (`TabCountPagination`): `{ count, counts, next, previous, results }`, where `counts`
 * is the badge count of every tab. This file maps each result row to the screen's
 * `Filing` and nothing else reads the backend's shape.
 *
 * `establishment` is left off: in single-court dev the backend covers every establishment
 * where the caller holds the scrutiny action. Add it when the officer works more than one.
 */

import { api, isApiError, type ApiClient } from "@/lib/api";
import { PAPER_REASON_CODES } from "@/lib/filing/data/cases-api";
import { PAPER_FALLBACK_REASONS } from "@/lib/filing/options";
import { isContactListRef } from "@/lib/employee/contact-fields";
import { NOT_PROVIDED, printedValue } from "@/lib/employee/filed-value";
import { htmlToText } from "@/lib/rich-text/plain";

import type {
  Ball,
  BundleDoc,
  BundleDocKind,
  CaseParty,
  Courtroom,
  Field,
  FieldGroupDef,
  Filing,
  FlagDraft,
  FlagEdit,
  FlatField,
  GroupIcon,
  HistoryEvent,
  HistoryItem,
  QueueOwner,
  ReturnAnswer,
  ReturnedItem,
  ReturnRound,
  SavedFlagMap,
  ScrutinyCase,
  SectionDef,
} from "../types";
import type { ScrutinyQueuePage, ScrutinyQueueParams, ScrutinyRepository } from "./repository";
import { NoOpenRoundError, StaleVersionError } from "./repository";

const DASH = "—";

/** A claim or flag write, with the backend's "no open round" refusal as the contract's error. */
async function inOpenRound<T>(write: Promise<T>): Promise<T> {
  try {
    return await write;
  } catch (error) {
    if (isApiError(error) && error.hasCode("E09001")) throw new NoOpenRoundError();
    throw error;
  }
}
const BALLS: Ball[] = ["registry", "advocate", "closed"];

/**
 * The composer's document-reason labels (`DOC_REASONS`) ↔ the backend's `DocumentIssue`
 * codes. The screen keeps the label; the API speaks the code. A code with no label — the
 * backend's `OTHER` — maps to no chip, so the reason reads as absent and the note carries
 * the issue.
 */
const REASON_CODE: Record<string, string> = {
  "Blurry / unreadable": "BLURRY_UNREADABLE",
  "Wrong document": "WRONG_DOCUMENT",
  "Page missing": "PAGE_MISSING",
};
const REASON_LABEL: Record<string, string> = Object.fromEntries(
  Object.entries(REASON_CODE).map(([label, code]) => [code, label]),
);

/** A composer reason label → the backend reason code (empty when none or unknown). */
function reasonCode(reason: string | null): string {
  return reason ? (REASON_CODE[reason] ?? "") : "";
}

/** The screen's owner filter → the backend's `claimed` value. */
const CLAIMED: Record<QueueOwner, string> = {
  anyone: "anyone",
  me: "me",
  unclaimed: "unassigned",
};

type Person = { id?: unknown; name?: unknown };

type ScrutinyRowBody = {
  case_id?: unknown;
  filing_number?: unknown;
  parties?: unknown;
  case_type?: { key?: unknown; label?: unknown } | null;
  stage_label?: unknown;
  reason?: unknown;
  advocate?: unknown;
  with?: Person | null;
  waiting_days?: unknown;
};

type QueueBody = {
  counts?: Record<string, unknown> | null;
  results?: unknown;
};

const text = (value: unknown): string => (typeof value === "string" ? value : "");
const num = (value: unknown): number => (typeof value === "number" ? value : 0);

/**
 * One backend row → one `Filing`. `ball` is the tab fetched: every returned row sits in
 * that tab, so the row need not carry it. `self` marks the signed-in officer's own
 * filings; the backend does not flag them, so a `me` fetch is all self and any other is
 * not (the "who" column is the same either way).
 */
function toFiling(row: ScrutinyRowBody, ball: Ball, self: boolean): Filing {
  const who = text(row.with?.name);
  return {
    // `filing_number` is null until a case is registered; the row still needs a stable,
    // unique key and link target, so fall back to the case id.
    no: text(row.filing_number) || text(row.case_id),
    // The detail endpoint is keyed by the case id; the row's link carries it, since `no`
    // may be a filing number.
    caseId: text(row.case_id) || undefined,
    parties: text(row.parties),
    type: text(row.case_type?.label),
    stage: text(row.stage_label),
    ball,
    reason: text(row.reason),
    advocate: text(row.advocate) || DASH,
    who: who || DASH,
    days: num(row.waiting_days),
    self,
  };
}

function toCounts(body: QueueBody): Record<Ball, number> {
  const counts = body.counts ?? {};
  return Object.fromEntries(BALLS.map((ball) => [ball, num(counts[ball])])) as Record<Ball, number>;
}

/* ── detail: GET /scrutiny/{case_id}/ → ScrutinyCase ──────────────────────── */

type FieldBody = {
  ref?: unknown;
  label?: unknown;
  value?: unknown;
  source_document_id?: unknown;
  /** When `false`, the officer cannot flag this field (auto-computed). Added in backend PR #489. */
  flaggable?: unknown;
};
type GroupBody = { title?: unknown; fields?: unknown };
type SectionBody = { id?: unknown; title?: unknown; groups?: unknown };
type BundleBody = {
  no?: unknown;
  kind?: unknown;
  name?: unknown;
  document_id?: unknown;
  page?: unknown;
  poor_scan?: unknown;
};
/** One flag as the backend serializes it (`FlagSerializer`); the fields the screen reads. */
type FlagBody = {
  id?: unknown;
  target_type?: unknown;
  target_ref?: unknown;
  reason_code?: unknown;
  note?: unknown;
  /** The flag linked to this one — the document flag of a field flag, or its field. */
  linked_flag?: unknown;
};

/** One flag the previous round raised, with the filer's responses (`RaisedLastRoundSerializer`). */
type RaisedFlagBody = {
  id?: unknown;
  target_type?: unknown;
  target_ref?: unknown;
  note?: unknown;
  value_at_flag?: unknown;
  /** The flag this one was auto-marked from (chain-marked date), or `null`. */
  auto_marked_by?: unknown;
  responses?: unknown;
};

/** One filer response on a raised flag (`FlagResponseSerializer`). */
type FlagResponseBody = {
  kind?: unknown;
  note?: unknown;
  responded_at?: unknown;
  /** For REUPLOADED responses: the new document that replaced the flagged one. */
  document_id?: unknown;
};

/** One entry in the round history (`HistoryEntrySerializer`). */
type HistoryEntryBody = {
  kind?: unknown;
  at?: unknown;
  text?: unknown;
  round?: unknown;
  items?: unknown;
};

/** One item inside a SENT_BACK history entry (`HistoryItemSerializer`). */
type HistoryItemBody = {
  flag_id?: unknown;
  target_ref?: unknown;
  target_type?: unknown;
  target_label?: unknown;
  value_at_flag?: unknown;
  answer?: unknown;
};

/** The full history response (`HistorySerializer`). */
type HistoryBody = {
  entries?: unknown;
};

type NamedBody = { id?: unknown; name?: unknown };

type DetailBody = {
  case?: {
    id?: unknown;
    filing_number?: unknown;
    parties?: unknown;
    submitted_at?: unknown;
    advocate?: unknown;
  } | null;
  round?: { number?: unknown; summary?: unknown } | null;
  sections?: unknown;
  bundle?: unknown;
  checklist?: unknown;
  flags?: { draft?: unknown; raised_last_round?: unknown } | null;
  workflow_version?: unknown;
  /** Pre-filled courtroom from a prior forward/register on this case, or `null`. */
  courtroom?: NamedBody | null;
  /** All courtrooms available for this establishment. */
  courtrooms?: unknown;
  /** Present only when the case was signed on a physically signed copy (`SCR-15`). */
  paper_upload?: { reason?: unknown; reason_note?: unknown; given_at?: unknown } | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** An address object, in reading order; falls back to any string/number values it carries. */
const ADDRESS_KEYS = ["line1", "line2", "city", "district", "state", "pincode"];
function objectText(o: Record<string, unknown>): string {
  const address = ADDRESS_KEYS.map((key) => o[key]).filter(
    (part): part is string => typeof part === "string" && part.trim() !== "",
  );
  if (address.length) return address.join(", ");
  return Object.values(o)
    .filter((part): part is string | number => typeof part === "string" || typeof part === "number")
    .map(String)
    .filter((part) => part.trim() !== "")
    .join(", ");
}

/**
 * A backend field value → the row's display string. Rich-text comes as HTML, so it is
 * flattened to plain paragraphs (and marked `long`, which the row renders with line breaks);
 * an address comes as an object; a list (addresses, "advocate for") is joined. Anything else
 * becomes a plain string instead of the `[object Object]` a bare `String()` would show.
 */
const HTML_TAG = /<[^>]+>/;
function scalarValue(value: unknown, ref = ""): { text: string; long: boolean } {
  if (value === null || value === undefined) return { text: "", long: false };
  // A date or an amount reads as the complaint prints it.
  const printed = printedValue(ref, value);
  if (printed !== null) return { text: printed, long: false };
  if (typeof value === "string") {
    return HTML_TAG.test(value)
      ? { text: htmlToText(value), long: true }
      : { text: value, long: false };
  }
  // A yes/no answer is stored as true/false; it is read as Yes/No, as the form asked it.
  if (typeof value === "boolean") return { text: value ? "Yes" : "No", long: false };
  if (typeof value === "number") return { text: String(value), long: false };
  if (isRecord(value)) return { text: objectText(value), long: false };
  return { text: "", long: false };
}

/** A list of contacts reads one per line, as the complaint prints it. */
function normalizeValue(value: unknown, ref = ""): { text: string; long: boolean } {
  if (Array.isArray(value) && isContactListRef(ref)) {
    const lines = value.map((item) => scalarValue(item).text).filter(Boolean);
    return { text: lines.join("\n"), long: lines.length > 1 };
  }
  if (Array.isArray(value)) {
    // Police stations come one per address, `null` where none was given: keep each in its
    // address's place rather than closing the gap.
    if (value.includes(null) && value.some((item) => typeof item === "string")) {
      return { text: value.map((item) => scalarValue(item).text || DASH).join("\n"), long: true };
    }
    const items = value.map((item) => scalarValue(item, ref));
    // One line per address; a plain list ("advocate for") reads inline.
    const stacked = value.some(isRecord);
    return {
      text: items
        .map((item) => item.text)
        .filter(Boolean)
        .join(stacked ? "\n" : ", "),
      long: stacked || items.some((item) => item.long),
    };
  }
  return scalarValue(value, ref);
}

function toField(body: FieldBody): Field {
  const doc = text(body.source_document_id);
  const { text: shown, long } = normalizeValue(body.value, text(body.ref));
  // A field the filing has no value for says so, as the case file does, not a blank.
  const value = shown || NOT_PROVIDED;
  return {
    id: text(body.ref),
    label: text(body.label),
    value,
    ...(long ? { long: true } : {}),
    // The backend names the source document but cannot serve its content yet, so there
    // is a `doc` to point at but no `region`/`thumb` to show.
    ...(doc ? { doc } : {}),
    // Absent means flaggable; only record the explicit false so absent fields stay truthy.
    ...(body.flaggable === false ? { flaggable: false } : {}),
  };
}

/**
 * The 4 tabs the workbench shows, and which of the backend's granular sections
 * (`scrutiny/ports.py` `SECTIONS`) fold into each as groups — the same shape the sandbox
 * builds in `caseFromDraft` (Parties, Case details, Evidence, Affidavit). The backend
 * sends the flat sections (Litigant, Advocate, Accused, Cheque, Legal demand notice,
 * Jurisdiction and limitation, Prayer, Witnesses, Affidavit); each becomes a group under
 * its tab. A tab with no groups is dropped.
 */
type TabId = "party" | "case" | "evid" | "aff";

const TABS: { id: TabId; num: string; title: string }[] = [
  { id: "party", num: "1", title: "Parties" },
  { id: "case", num: "2", title: "Case details" },
  { id: "evid", num: "3", title: "Evidence" },
  { id: "aff", num: "4", title: "Affidavit" },
];

const SECTION_TAB: Record<string, TabId> = {
  LIT: "party",
  ADV: "party",
  ACC: "party",
  CHQ: "case",
  LDN: "case",
  JUR: "case",
  PRY: "case",
  WIT: "evid",
  DCM: "evid",
  AFF: "aff",
};

const SECTION_ICON: Record<string, GroupIcon> = {
  LIT: "user",
  ADV: "user",
  ACC: "user",
  CHQ: "cheque",
  LDN: "mail",
  JUR: "scale",
  PRY: "memo",
  WIT: "userSearch",
  DCM: "doc",
  AFF: "pen",
};

function toGroup(code: string, body: GroupBody, index: number): FieldGroupDef {
  const fields = Array.isArray(body.fields) ? (body.fields as FieldBody[]).map(toField) : [];
  return {
    id: `${code || "sec"}-${index}`,
    icon: SECTION_ICON[code] ?? "doc",
    title: text(body.title),
    fields,
  };
}

/**
 * The backend's flat sections → the 4 tabs, each granular section a group under its tab.
 * `documentsGroup`, built from the bundle, is added to Evidence — the backend emits no
 * `DCM` field section, but the case's documents live in the bundle, so Evidence › Documents
 * is built from there (see `documentRows`).
 */
function toSections(raw: unknown, documentsGroup: FieldGroupDef | null): SectionDef[] {
  const sections = Array.isArray(raw) ? (raw as SectionBody[]) : [];
  const groupsByTab = new Map<TabId, FieldGroupDef[]>();
  for (const section of sections) {
    const code = text(section.id);
    // An unknown section code lands in Case details rather than vanishing.
    const tab = SECTION_TAB[code] ?? "case";
    const groups = Array.isArray(section.groups) ? (section.groups as GroupBody[]) : [];
    const mapped = groups.map((group, i) => toGroup(code, group, i));
    const whole = SECTION_FLAG_CODES.has(code)
      ? [wholeSectionGroup(code, text(section.title))]
      : [];
    groupsByTab.set(tab, [...(groupsByTab.get(tab) ?? []), ...mapped, ...whole]);
  }
  if (documentsGroup) {
    groupsByTab.set("evid", [...(groupsByTab.get("evid") ?? []), documentsGroup]);
  }
  return TABS.flatMap((tab) => {
    const groups = groupsByTab.get(tab.id);
    return groups && groups.length ? [{ id: tab.id, num: tab.num, title: tab.title, groups }] : [];
  });
}

/**
 * The sections an officer can flag as a whole (`SCR-02`): any value in them may change, and a
 * record (a party, a cheque, a notice) may be added or taken away. The affidavit is one field
 * already, so it has no whole-section flag.
 */
const SECTION_FLAG_CODES = new Set(["LIT", "ADV", "ACC", "CHQ", "LDN", "JUR", "PRY", "WIT"]);

/** The prefix of a whole section's row id: `section:LDN`. */
export const WHOLE_SECTION_PREFIX = "section:";

/**
 * A row standing for a whole section, so the officer flags it with the same composer, and it is
 * listed and counted with the other flags. Its value is empty: there is nothing filed to read.
 */
function wholeSectionGroup(code: string, title: string): FieldGroupDef {
  return {
    id: `${code}-whole`,
    icon: SECTION_ICON[code] ?? "doc",
    title: `${title || code}: whole section`,
    fields: [{ id: `${WHOLE_SECTION_PREFIX}${code}`, label: "Whole section", value: "" }],
  };
}

const BUNDLE_KIND: Record<string, BundleDocKind> = { GENERATED: "generated", SCAN: "scan" };

function toBundleDoc(body: BundleBody): BundleDoc {
  const page = num(body.page);
  return {
    id: text(body.document_id),
    name: text(body.name),
    kind: BUNDLE_KIND[text(body.kind)] ?? "scan",
    no: num(body.no),
    // A GENERATED entry is a page of the complaint PDF; the viewer renders that page.
    ...(page > 0 ? { page } : {}),
    poorScan: body.poor_scan === true,
    // `scan` docs are fetched by id from the stream endpoint, `generated` pages from the
    // complaint PDF — both in the bundle viewer (see `openDocument`/`getComplaintPdf`).
  };
}

/**
 * Evidence › Documents, built from the bundle: one row per case document, linked to its
 * bundle page (`docrow`/`docRow`) so selecting it opens that document — which shows
 * "preview not available yet" until the backend can serve its content. The backend emits
 * no `DCM` field section, so this is where the officer sees the document list.
 */
/** The Evidence › Documents row id for a bundle document — one convention, used both when
 *  building the rows and when mapping a document flag back to its row. */
function docRowId(documentId: string): string {
  return `d-${documentId}`;
}

function documentRows(bundle: BundleDoc[]): {
  group: FieldGroupDef;
  docRow: Record<string, string>;
} | null {
  if (!bundle.length) return null;
  const docRow: Record<string, string> = {};
  const fields: Field[] = bundle.map((doc) => {
    const rowId = docRowId(doc.id);
    docRow[doc.id] = rowId;
    return {
      id: rowId,
      label: doc.name,
      value: "",
      docrow: doc.id,
      ...(doc.poorScan ? { scannote: "Poor scan — check for blur or missing pages" } : {}),
    };
  });
  return { group: { id: "docs", icon: "doc", title: "Documents", fields }, docRow };
}

/** `PhysicalSignReason`, in the words the filer picked from. */
const PAPER_REASON_LABEL: Record<string, string> = Object.fromEntries(
  PAPER_FALLBACK_REASONS.map(({ id, label }) => [PAPER_REASON_CODES[id], label]),
);

/**
 * The paper upload's reason, on the Affidavit tab. It is not one of the backend's fields, so
 * it cannot be flagged.
 */
function withPaperUpload(sections: SectionDef[], upload: DetailBody["paper_upload"]): SectionDef[] {
  if (!upload) return sections;
  const code = text(upload.reason);
  const note = text(upload.reason_note).trim();
  const given = isoToDate(upload.given_at);
  const reason = [PAPER_REASON_LABEL[code] ?? code, note].filter(Boolean).join(" — ");
  const group: FieldGroupDef = {
    id: "paper-upload",
    icon: "pen",
    title: "Signed on paper",
    fields: [
      {
        id: "aff-paper-reason",
        label: "Why signed on paper",
        value: given ? `${reason} · given ${given}` : reason,
        flaggable: false,
      },
    ],
  };
  if (sections.some((section) => section.id === "aff")) {
    return sections.map((section) =>
      section.id === "aff" ? { ...section, groups: [...section.groups, group] } : section,
    );
  }
  return [...sections, { id: "aff", num: "4", title: "Affidavit", groups: [group] }];
}

/** "A v. B" → complainant and accused; a line that does not split keeps the whole. */
function splitParties(parties: string): { complainant: string; accused: string } {
  const at = parties.indexOf(" v. ");
  if (at === -1) return { complainant: parties, accused: "" };
  return { complainant: parties.slice(0, at), accused: parties.slice(at + 4) };
}

function toParty(detailCase: NonNullable<DetailBody["case"]>): CaseParty {
  const { complainant, accused } = splitParties(text(detailCase.parties));
  const submittedAt = text(detailCase.submitted_at);
  return {
    complainant,
    accused,
    submitted: submittedAt ? `Submitted ${submittedAt}` : "",
    advocate: text(detailCase.advocate),
  };
}

function flatten(sections: SectionDef[]): FlatField[] {
  return sections.flatMap((section) =>
    section.groups.flatMap((group) =>
      group.fields.map((field) => ({
        ...field,
        group: group.title,
        section: section.title,
        sectionId: section.id,
      })),
    ),
  );
}

function indexBy<T extends { id: string }>(items: T[]): Record<string, T> {
  return Object.fromEntries(items.map((item) => [item.id, item]));
}

/**
 * The round's draft flags → the screen's `SavedFlagMap`, keyed by the id each sits on: a
 * field flag by its field ref, a document flag by its Evidence › Documents row (`docRow`).
 * `linked_flag` ties a field flag to the document raised with it, so the row and the field
 * each point at the other the way the composer wrote them. Section and oath flags have no
 * row in this workbench and are skipped.
 */
function buildSavedFlags(drafts: FlagBody[], docRow: Record<string, string>): SavedFlagMap {
  // First pass: the screen id each flag id resolves to, so a `linked_flag` can be followed.
  const feIdByFlag = new Map<string, { feId: string; isField: boolean }>();
  for (const draft of drafts) {
    const flagId = text(draft.id);
    const ref = text(draft.target_ref);
    if (!flagId) continue;
    if (draft.target_type === "FIELD") {
      feIdByFlag.set(flagId, { feId: ref, isField: true });
    } else if (draft.target_type === "SECTION" && ref) {
      // A whole section sits on its own row, and reads like a field flag: a note, no reason.
      feIdByFlag.set(flagId, { feId: `${WHOLE_SECTION_PREFIX}${ref}`, isField: true });
    } else if (draft.target_type === "DOCUMENT" && docRow[ref]) {
      feIdByFlag.set(flagId, { feId: docRow[ref], isField: false });
    }
  }
  const out: SavedFlagMap = {};
  for (const draft of drafts) {
    const flagId = text(draft.id);
    const entry = feIdByFlag.get(flagId);
    if (!entry) continue;
    const linked = feIdByFlag.get(text(draft.linked_flag));
    out[entry.feId] = {
      flagId,
      flag: {
        // Only a document flag carries a structured reason; a field flag never does.
        reason: entry.isField ? null : (REASON_LABEL[text(draft.reason_code)] ?? null),
        comment: text(draft.note) || null,
        linkedTo: entry.isField ? (linked?.feId ?? null) : null,
        linkedFrom: entry.isField ? null : (linked?.feId ?? null),
      },
    };
  }
  return out;
}

/** An ISO datetime string → "9 Jun 2026" (the format the history panel shows). */
function isoToDate(value: unknown): string {
  if (typeof value !== "string") return "";
  const d = new Date(value);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/** Backend `ResponseKind` → the screen's `ReturnAnswer` ("edited" / "kept" / "replaced"). */
const RESPONSE_ANSWER: Record<string, ReturnAnswer> = {
  CORRECTED: "edited",
  REUPLOADED: "replaced",
  EXPLAINED: "kept",
};

/**
 * Build the previous round's send-back info from the detail's `raised_last_round` and the
 * round history, so the Changes tab can show what the advocate corrected, kept or re-uploaded.
 *
 * Non-FIELD/DOCUMENT targets are skipped. Chain-marked date flags (auto_marked_by set) are
 * not errors the officer marked, so they go in `chained`, read-only: the backend counts them
 * answered once their source is, so they cannot be raised again from here, but the officer
 * still sees the dates the advocate changed.
 */
function toReturnRound(
  raised: RaisedFlagBody[],
  round: number,
  advocate: string,
  history: HistoryBody | null,
): ReturnRound | null {
  const items: ReturnedItem[] = [];
  const chained: ReturnedItem[] = [];
  const refOfFlag = new Map(raised.map((flag) => [text(flag.id), text(flag.target_ref)]));
  for (const flag of raised) {
    const sourceId = typeof flag.auto_marked_by === "string" ? flag.auto_marked_by : "";
    const type = text(flag.target_type);
    if (type !== "FIELD" && type !== "DOCUMENT") continue;
    if (sourceId && type !== "FIELD") continue;
    const ref = text(flag.target_ref);
    if (!ref) continue;
    const responses = Array.isArray(flag.responses) ? (flag.responses as FlagResponseBody[]) : [];
    const lastResponse = responses[responses.length - 1];
    if (!lastResponse) continue;
    const kind = text(lastResponse.kind);
    const answer: ReturnAnswer = RESPONSE_ANSWER[kind] ?? "edited";
    // DOCUMENT rows live under Evidence → Documents, keyed by `d-{uuid}` in fieldById.
    // For a replaced document the original UUID is inactive (soft-deleted by replace_document),
    // so it no longer appears in the bundle. Use the replacement document's UUID from the
    // last REUPLOADED response instead — that document is active and present in the bundle.
    let fieldId: string;
    if (type === "DOCUMENT") {
      const replacementId = answer === "replaced" ? text(lastResponse.document_id) : "";
      fieldId = docRowId(replacementId || ref);
    } else {
      fieldId = ref;
    }
    const reasonText = text(lastResponse.note);
    const flagId = text(flag.id);
    const chainedFrom = sourceId ? refOfFlag.get(sourceId) : undefined;
    (sourceId ? chained : items).push({
      fieldId,
      ...(flagId ? { flagId } : {}),
      note: text(flag.note),
      // Format the JSON value_at_flag the same way a live field value is formatted, so the
      // word-diff has matching token boundaries. Documents store null; they show no Before text.
      was: type === "FIELD" ? normalizeValue(flag.value_at_flag, ref).text : "",
      answer,
      ...(reasonText && answer === "kept" ? { reason: reasonText } : {}),
      answered: isoToDate(lastResponse.responded_at),
      ...(chainedFrom ? { chainedFrom } : {}),
    });
  }
  if (!items.length) return null;

  const rawEntries = history && history.entries;
  const entries = Array.isArray(rawEntries) ? (rawEntries as HistoryEntryBody[]) : [];
  const prevRound = round - 1;

  const sentBackEntry = entries.find(
    (e) => text(e.kind) === "SENT_BACK" && num(e.round) === prevRound,
  );
  // "Scrutiny started · Officer Name" — the name follows the last " · " in the STARTED entry.
  const startedEntry = entries.find(
    (e) => text(e.kind) === "STARTED" && num(e.round) === prevRound,
  );
  const resubmittedEntry = entries.find(
    (e) => text(e.kind) === "RESUBMITTED" && num(e.round) === round,
  );

  const startedText = text(startedEntry?.text);
  const sentBackBy = startedText.includes(" · ") ? (startedText.split(" · ").pop() ?? "") : "";

  return {
    round,
    sentBack: isoToDate(sentBackEntry?.at),
    sentBackBy,
    resubmitted: isoToDate(resubmittedEntry?.at),
    resubmittedBy: advocate,
    items,
    ...(chained.length ? { chained } : {}),
  };
}

function toCourtroom(body: NamedBody): Courtroom {
  return { id: text(body.id), name: text(body.name) };
}

/**
 * Map backend history entries to the HistorySheet's event list.
 *
 * The backend `text` field encodes both the event label and secondary info
 * (officer name, item count) separated by " · ". For SENT_BACK entries the
 * " · round N" suffix is part of the title; for all others the suffix moves
 * into `meta` alongside the formatted date.
 *
 */
function toHistoryEvents(entries: HistoryEntryBody[]): HistoryEvent[] {
  if (!entries.length) return [];
  return entries.map((entry, i) => {
    const kind = text(entry.kind);
    const entryText = text(entry.text);
    const at = isoToDate(entry.at);
    const status: HistoryEvent["status"] = i === entries.length - 1 ? "current" : "past";

    // SENT_BACK/SENT_BACK_AT_REGISTRATION: the whole text is the title (the " · round N"
    // suffix identifies the round, not an officer name). All other events split at the
    // first " · " so the secondary info (officer, courtroom, item count) moves to meta.
    const sepIdx = entryText.indexOf(" · ");
    const keepWhole = kind === "SENT_BACK" || kind === "SENT_BACK_AT_REGISTRATION";
    const title = keepWhole || sepIdx === -1 ? entryText : entryText.slice(0, sepIdx);
    const suffix = keepWhole || sepIdx === -1 ? "" : entryText.slice(sepIdx); // " · ..."
    const meta = at ? `${at}${suffix}` : suffix.slice(3);

    const rawItems = Array.isArray(entry.items) ? (entry.items as HistoryItemBody[]) : [];
    const items: HistoryItem[] | undefined =
      rawItems.length > 0
        ? rawItems.map((item) => {
            const isDocument = text(item.target_type) === "DOCUMENT";
            const answer = isRecord(item.answer) ? item.answer : null;
            const answerKind = text(answer?.kind);
            const rawRef = text(item.target_ref) || text(item.flag_id);
            return {
              ref: isDocument && rawRef ? docRowId(rawRef) : rawRef,
              what: `${text(item.target_label)} · ${isDocument ? "re-upload" : "flag"}`,
              was: isDocument ? "" : normalizeValue(item.value_at_flag).text,
              status: text(answer?.text) || "not answered",
              ...(answerKind === "" ? { open: true } : {}),
            };
          })
        : undefined;

    return { status, title, meta, ...(items !== undefined ? { items } : {}) };
  });
}

/** The backend detail payload → the workbench's `ScrutinyCase`. */
function toScrutinyCase(body: DetailBody, history: HistoryBody | null = null): ScrutinyCase {
  const detailCase = body.case ?? {};
  const round = body.round ?? {};
  const bundle = Array.isArray(body.bundle) ? (body.bundle as BundleBody[]).map(toBundleDoc) : [];
  const documents = documentRows(bundle);
  const docRow = documents?.docRow ?? {};
  const sections = withPaperUpload(
    toSections(body.sections, documents?.group ?? null),
    body.paper_upload,
  );
  const allFields = flatten(sections);
  const drafts = Array.isArray(body.flags?.draft) ? (body.flags.draft as FlagBody[]) : [];
  const raisedLastRound = Array.isArray(body.flags?.raised_last_round)
    ? (body.flags.raised_last_round as RaisedFlagBody[])
    : [];
  const roundNumber = num(round.number) || 1;
  const advocate = text(detailCase.advocate);
  const returned =
    roundNumber > 1 ? toReturnRound(raisedLastRound, roundNumber, advocate, history) : null;
  const courtrooms = Array.isArray(body.courtrooms)
    ? (body.courtrooms as NamedBody[]).map(toCourtroom).filter((cr) => cr.id)
    : [];
  const prefillCourtroom =
    isRecord(body.courtroom) && text(body.courtroom.id) ? toCourtroom(body.courtroom) : null;
  const filing: Filing = {
    no: text(detailCase.filing_number) || text(detailCase.id),
    caseId: text(detailCase.id) || undefined,
    parties: text(detailCase.parties),
    // The detail does not carry the case type, stage, ball, reason, age or holder the
    // queue row does; the header reads from `party` below, so these stay empty until the
    // detail grows them (see open-questions).
    type: "",
    stage: "",
    ball: "registry",
    reason: "",
    advocate: text(detailCase.advocate) || DASH,
    who: DASH,
    days: 0,
  };
  return {
    filing,
    party: toParty(detailCase),
    sections,
    allFields,
    fieldById: indexBy(allFields),
    bundle,
    docById: indexBy(bundle),
    // Each bundle document is linked to its Evidence › Documents row, so selecting the row
    // opens the document (and selecting a flagged field points at its source document).
    docRow,
    checks: Array.isArray(body.checklist) ? (body.checklist as unknown[]).map(text) : [],
    history: toHistoryEvents(
      Array.isArray(history?.entries) ? (history.entries as HistoryEntryBody[]) : [],
    ),
    historySummary: text(round.summary),
    historyRound: roundNumber,
    returned,
    // The optimistic-lock version the send-back sends back as `If-Match`, and the flags the
    // officer has drafted but not yet sent — so reopening the case resumes the work.
    workflowVersion: typeof body.workflow_version === "number" ? body.workflow_version : null,
    savedFlags: buildSavedFlags(drafts, docRow),
    courtrooms,
    prefillCourtroom,
  };
}

export class HttpScrutinyRepository implements ScrutinyRepository {
  constructor(private readonly client: ApiClient = api) {}

  async listQueue({ tab, claimed, search }: ScrutinyQueueParams): Promise<ScrutinyQueuePage> {
    const body = await this.client.get<QueueBody>("scrutiny/cases", {
      query: { tab, claimed: CLAIMED[claimed], search: search || undefined },
    });
    const results = Array.isArray(body.results) ? (body.results as ScrutinyRowBody[]) : [];
    return {
      rows: results.map((row) => toFiling(row, tab, claimed === "me")),
      counts: toCounts(body),
    };
  }

  async getCaseDetail(caseId: string): Promise<ScrutinyCase | null> {
    try {
      // Fetch the detail and history in parallel. The history endpoint is best-effort: a
      // failure leaves dates and officer names empty but does not block the workbench.
      const [body, history] = await Promise.all([
        this.client.get<DetailBody>(`scrutiny/cases/${encodeURIComponent(caseId)}`),
        this.client
          .get<HistoryBody>(`scrutiny/cases/${encodeURIComponent(caseId)}/history`)
          .catch(() => null),
      ]);
      return toScrutinyCase(body, history);
    } catch (error) {
      // A 404 is a real answer — no case has that id — not a failure to retry.
      if (isApiError(error) && error.kind === "http" && error.status === 404) return null;
      throw error;
    }
  }

  async openDocument(caseId: string, caseDocumentId: string): Promise<Blob> {
    const file = await this.client.get<Blob>(
      `cases/${encodeURIComponent(caseId)}/case-documents/${encodeURIComponent(caseDocumentId)}/stream`,
      { responseType: "blob" },
    );
    if (!(file instanceof Blob)) throw new Error("The server did not return the document file.");
    return file;
  }

  async getComplaintPdf(caseId: string): Promise<Blob> {
    const pdf = await this.client.get<Blob>(`cases/${encodeURIComponent(caseId)}/complaint-pdf`, {
      responseType: "blob",
      headers: { accept: "application/pdf, application/json" },
    });
    if (!(pdf instanceof Blob)) throw new Error("The server did not return the complaint PDF.");
    return pdf;
  }

  async startScrutiny(caseId: string): Promise<void> {
    await inOpenRound(this.client.post(`scrutiny/cases/${encodeURIComponent(caseId)}/start`));
  }

  async draftFlag(caseId: string, input: FlagDraft): Promise<SavedFlagMap> {
    const payload = input.ref.startsWith(WHOLE_SECTION_PREFIX)
      ? {
          target_type: "SECTION",
          target_ref: input.ref.slice(WHOLE_SECTION_PREFIX.length),
          note: input.note,
        }
      : input.target === "document"
        ? {
            target_type: "DOCUMENT",
            target_ref: input.ref,
            note: input.note,
            reason_code: reasonCode(input.reason),
          }
        : {
            target_type: "FIELD",
            target_ref: input.ref,
            note: input.note,
            // "Save both": the document raised with the field, in one call.
            document_issue: input.documentIssue
              ? {
                  document_id: input.documentIssue.documentId,
                  reason_code: reasonCode(input.documentIssue.reason),
                  note: input.documentIssue.note,
                }
              : null,
          };
    const created = await inOpenRound(
      this.client.post<FlagBody[]>(`scrutiny/cases/${encodeURIComponent(caseId)}/flags/`, payload),
    );
    const list = Array.isArray(created) ? created : [];
    // Map each created document flag to its row by the same `d-<id>` convention as the
    // detail, so the field and its linked document resolve to the ids the screen uses.
    const docRow: Record<string, string> = {};
    for (const flag of list) {
      if (flag.target_type !== "DOCUMENT") continue;
      const ref = text(flag.target_ref);
      if (ref) docRow[ref] = docRowId(ref);
    }
    return buildSavedFlags(list, docRow);
  }

  async editFlag(caseId: string, flagId: string, input: FlagEdit): Promise<void> {
    const body: Record<string, unknown> = {};
    if (input.note !== undefined) body.note = input.note;
    if (input.reason !== undefined) body.reason_code = reasonCode(input.reason);
    await inOpenRound(
      this.client.patch(
        `scrutiny/cases/${encodeURIComponent(caseId)}/flags/${encodeURIComponent(flagId)}`,
        body,
      ),
    );
  }

  async withdrawFlag(caseId: string, flagId: string): Promise<void> {
    await inOpenRound(
      this.client.delete(
        `scrutiny/cases/${encodeURIComponent(caseId)}/flags/${encodeURIComponent(flagId)}`,
      ),
    );
  }

  async register(
    caseId: string,
    expectedVersion: number | null,
    registrationType: string,
    courtroomId: string | null,
  ): Promise<void> {
    try {
      await this.client.post(
        `scrutiny/cases/${encodeURIComponent(caseId)}/register`,
        { registration_type: registrationType, courtroom_id: courtroomId },
        { headers: expectedVersion !== null ? { "If-Match": String(expectedVersion) } : undefined },
      );
    } catch (error) {
      if (isApiError(error) && (error.status === 412 || error.codes.includes("E08005")))
        throw new StaleVersionError();
      throw error;
    }
  }

  async raiseAgain(caseId: string, flagId: string, note?: string): Promise<SavedFlagMap> {
    const created = await inOpenRound(
      this.client.post<FlagBody[]>(
        `scrutiny/cases/${encodeURIComponent(caseId)}/flags/${encodeURIComponent(flagId)}/raise-again/`,
        note ? { note } : {},
      ),
    );
    const list = Array.isArray(created) ? created : [];
    const docRow: Record<string, string> = {};
    for (const flag of list) {
      if (flag.target_type !== "DOCUMENT") continue;
      const ref = text(flag.target_ref);
      if (ref) docRow[ref] = docRowId(ref);
    }
    return buildSavedFlags(list, docRow);
  }

  async sendBack(caseId: string, expectedVersion: number | null): Promise<void> {
    try {
      await this.client.post(`scrutiny/cases/${encodeURIComponent(caseId)}/send-back`, undefined, {
        headers: expectedVersion !== null ? { "If-Match": String(expectedVersion) } : undefined,
      });
    } catch (error) {
      if (isApiError(error) && (error.status === 412 || error.codes.includes("E08005")))
        throw new StaleVersionError();
      throw error;
    }
  }

  async forward(
    caseId: string,
    expectedVersion: number | null,
    registrationType: string,
    courtroomId: string | null,
  ): Promise<void> {
    try {
      await this.client.post(
        `scrutiny/cases/${encodeURIComponent(caseId)}/forward`,
        { registration_type: registrationType, courtroom_id: courtroomId },
        { headers: expectedVersion !== null ? { "If-Match": String(expectedVersion) } : undefined },
      );
    } catch (error) {
      if (isApiError(error) && (error.status === 412 || error.codes.includes("E08005")))
        throw new StaleVersionError();
      throw error;
    }
  }
}
