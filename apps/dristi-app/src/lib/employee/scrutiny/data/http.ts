/**
 * The scrutiny queue against the DRISTI backend (spec 0024 §7.1). Engineering owns this.
 *
 *   listQueue   GET /scrutiny/?tab=&claimed=&search=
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

import type {
  Ball,
  BundleDoc,
  BundleDocKind,
  CaseParty,
  Field,
  FieldGroupDef,
  Filing,
  FlagDraft,
  FlagEdit,
  FlagRaiseAgain,
  FlatField,
  GroupIcon,
  QueueOwner,
  ReturnAnswer,
  ReturnedItem,
  ReturnRound,
  SavedFlagMap,
  ScrutinyCase,
  SectionDef,
} from "../types";
import type { ScrutinyQueuePage, ScrutinyQueueParams, ScrutinyRepository } from "./repository";

const DASH = "—";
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
};
type GroupBody = { title?: unknown; fields?: unknown };
type SectionBody = { id?: unknown; title?: unknown; groups?: unknown };
type BundleBody = {
  no?: unknown;
  kind?: unknown;
  name?: unknown;
  /** Null for a generated document (the complaint, its affidavit): a page of the signed
   *  complaint, not an upload. */
  document_id?: unknown;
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
/** The filer's answer to a flag (`FlagResponseSerializer`). */
type ResponseBody = {
  kind?: unknown;
  note?: unknown;
  /** The upload that replaced a flagged document (`REUPLOADED`). */
  document_id?: unknown;
  responded_at?: unknown;
};
/** A flag the previous round sent back (`RaisedLastRoundSerializer`). */
type RaisedLastRoundBody = FlagBody & {
  target_label?: unknown;
  value_at_flag?: unknown;
  /** Every response, oldest first; the latest answer stands. */
  responses?: unknown;
  /** The flag that marked this one through the date chain. */
  auto_marked_by?: unknown;
  /** Its draft on this round when the officer raised it again, else null. */
  raised_again_flag_id?: unknown;
};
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
};

/** Coded values the party fields carry, in the words the row shows. */
const VALUE_LABEL: Record<string, string> = {
  INDIVIDUAL: "Individual",
  INSTITUTION: "Institution",
};

/** The parts of an address the backend sends, in the order a postal line reads them. */
const ADDRESS_PARTS = ["line1", "city", "district", "state", "pincode"] as const;

/**
 * A filed value → the string the row shows. The date facts arrive as strings, but the
 * party, prayer and affidavit fields (spec 0024 §7.2) also carry booleans (`LIT-1`
 * party-in-person), addresses (`{line1, city, …}`) and lists (an accused's addresses, the
 * parties an advocate acts for).
 */
function fieldValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "string") return VALUE_LABEL[value] ?? value;
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map(fieldValue).filter(Boolean).join("; ");
  if (typeof value === "object") {
    const address = value as Record<string, unknown>;
    return ADDRESS_PARTS.map((part) => fieldValue(address[part]))
      .filter(Boolean)
      .join(", ");
  }
  return String(value);
}

/** The PRD field id of a ref: `LIT-4[1]` → `LIT-4`. */
function fieldIdOf(ref: string): string {
  const at = ref.indexOf("[");
  return at === -1 ? ref : ref.slice(0, at);
}

/** Prose the officer reads as a paragraph: the prayer, the affidavits, a witness's purpose. */
const LONG_FIELDS = new Set(["PRY-1", "PRY-2", "PRY-3", "PRY-4", "LIT-27", "WIT-3"]);
/** Identifiers read character by character: a Bar registration, a CIN or PAN. */
const IDENT_FIELDS = new Set(["ADV-3", "LIT-18a"]);

function toField(body: FieldBody): Field {
  const ref = text(body.ref);
  const doc = text(body.source_document_id);
  const fieldId = fieldIdOf(ref);
  return {
    id: ref,
    label: text(body.label),
    value: fieldValue(body.value),
    ...(LONG_FIELDS.has(fieldId) ? { long: true } : {}),
    ...(IDENT_FIELDS.has(fieldId) ? { ident: true } : {}),
    // The backend names the source document but cannot serve its content yet, so there
    // is a `doc` to point at but no `region`/`thumb` to show.
    ...(doc ? { doc } : {}),
  };
}

/**
 * The 4 tabs the workbench shows, and which of the backend's granular sections
 * (`scrutiny/ports.py` `SECTIONS`) fold into each as groups — the same shape the sandbox
 * builds in `caseFromDraft` (Parties, Case details, Evidence, Affidavit). The backend
 * sends up to 10 flat sections (Litigant, Advocate, Accused, Cheque, Legal demand notice,
 * Jurisdiction and limitation, Prayer, Witnesses, Affidavit, Documents); each becomes a
 * group under its tab. A party section sends one group per party ("Complainant 1",
 * "Accused 2"), so each party is its own group. A tab with no group is dropped.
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
  AFF: "aff",
  DCM: "evid",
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
  AFF: "memo",
  DCM: "doc",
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
    groupsByTab.set(tab, [...(groupsByTab.get(tab) ?? []), ...mapped]);
  }
  if (documentsGroup) {
    groupsByTab.set("evid", [...(groupsByTab.get("evid") ?? []), documentsGroup]);
  }
  return TABS.flatMap((tab) => {
    const groups = groupsByTab.get(tab.id);
    return groups && groups.length ? [{ id: tab.id, num: tab.num, title: tab.title, groups }] : [];
  });
}

const BUNDLE_KIND: Record<string, BundleDocKind> = { GENERATED: "generated", SCAN: "scan" };

/**
 * The bundle id of a generated document. It has no document id (it is a page of the
 * signed complaint), so it is keyed by its bundle number instead — never a UUID, so it
 * cannot collide with an upload's id.
 */
function generatedDocId(no: number): string {
  return `generated-${no}`;
}

function toBundleDoc(body: BundleBody): BundleDoc {
  return {
    id: text(body.document_id) || generatedDocId(num(body.no)),
    name: text(body.name),
    kind: BUNDLE_KIND[text(body.kind)] ?? "scan",
    no: num(body.no),
    poorScan: body.poor_scan === true,
    // No `src`: the backend cannot serve the file yet, so the viewer shows the
    // "preview not available yet" state for this document.
  };
}

/**
 * Evidence › Documents, built from the bundle: one row per uploaded document, linked to its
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
  // Only uploads get a row: a generated document cannot be flagged (E09013 — the officer
  // flags its fields instead), so it stays in the bundle to read but not in the list.
  const uploads = bundle.filter((doc) => doc.kind !== "generated");
  if (!uploads.length) return null;
  const docRow: Record<string, string> = {};
  const fields: Field[] = uploads.map((doc) => {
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

/**
 * The flags a draft or a raise again created → the screen's `SavedFlagMap`. Each document
 * flag maps to its row by the same `d-<id>` convention as the detail, so the field and its
 * linked document resolve to the ids the screen uses.
 */
function savedFlagsFromCreated(created: FlagBody[]): SavedFlagMap {
  const docRow: Record<string, string> = {};
  for (const flag of created) {
    if (flag.target_type !== "DOCUMENT") continue;
    const ref = text(flag.target_ref);
    if (ref) docRow[ref] = docRowId(ref);
  }
  return buildSavedFlags(created, docRow);
}

/** The backend's answer kinds → the workbench's, in the advocate side's terms. An oath's
 *  "record again at signing" has no row here, so it is not mapped. */
const RETURN_ANSWER: Record<string, ReturnAnswer> = {
  CORRECTED: "edited",
  REUPLOADED: "replaced",
  EXPLAINED: "kept",
};

/** "2026-06-09T10:00:00+05:30" → "9 Jun 2026", in court time; empty when unreadable. */
function courtDate(value: unknown): string {
  const at = typeof value === "string" ? new Date(value) : null;
  if (!at || Number.isNaN(at.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(at);
}

/** The latest of the responses that answer a flag (a re-recorded oath is a record, not an
 *  answer, and is not mapped). */
function latestAnswer(flag: RaisedLastRoundBody): ResponseBody | null {
  const responses = Array.isArray(flag.responses) ? (flag.responses as ResponseBody[]) : [];
  for (let i = responses.length - 1; i >= 0; i--) {
    if (RETURN_ANSWER[text(responses[i].kind)]) return responses[i];
  }
  return null;
}

/**
 * The previous round's send-back and its answers (`flags.raised_last_round`) → the
 * workbench's `ReturnRound`: the Changes tab, the "was" values and "Raise again". `null`
 * on a first scrutiny.
 *
 * Each item sits on the row the screen shows now. A field keeps its ref. A re-uploaded
 * document sits on the upload that replaced it, which is the one on the case now. Items
 * with no row here (sections, oaths) and items with no answer of their own (a date the
 * chain marked, answered with its source) are left out. They still settle at the
 * officer's decision like every other flag.
 *
 * The detail does not say who sent the case back or when, so those stay empty. The case
 * was resubmitted on the day of the latest answer, by the case's advocate.
 */
function toReturnRound(
  raw: unknown,
  roundNumber: number,
  docRow: Record<string, string>,
  advocate: string,
): ReturnRound | null {
  const flags = Array.isArray(raw) ? (raw as RaisedLastRoundBody[]) : [];
  const items: ReturnedItem[] = [];
  let lastAnswered = "";
  for (const flag of flags) {
    const answer = latestAnswer(flag);
    if (!answer) continue;
    const kind = RETURN_ANSWER[text(answer.kind)];
    let fieldId = "";
    if (flag.target_type === "FIELD") {
      fieldId = text(flag.target_ref);
    } else if (flag.target_type === "DOCUMENT") {
      fieldId = docRow[text(answer.document_id)] ?? docRow[text(flag.target_ref)] ?? "";
    }
    if (!fieldId || !kind) continue;
    const respondedAt = text(answer.responded_at);
    if (respondedAt > lastAnswered) lastAnswered = respondedAt;
    const flagId = text(flag.id);
    items.push({
      fieldId,
      note: text(flag.note),
      // The value as flagged; a document flag has none, so its name stands for it.
      was:
        flag.target_type === "DOCUMENT" ? text(flag.target_label) : fieldValue(flag.value_at_flag),
      answer: kind,
      ...(kind === "kept" && text(answer.note) ? { reason: text(answer.note) } : {}),
      answered: courtDate(respondedAt),
      ...(flagId ? { flagId } : {}),
    });
  }
  if (!items.length) return null;
  return {
    round: roundNumber,
    sentBack: "",
    sentBackBy: "",
    resubmitted: courtDate(lastAnswered),
    resubmittedBy: advocate,
    items,
  };
}

/** The backend detail payload → the workbench's `ScrutinyCase`. */
function toScrutinyCase(body: DetailBody): ScrutinyCase {
  const detailCase = body.case ?? {};
  const round = body.round ?? {};
  const bundle = Array.isArray(body.bundle) ? (body.bundle as BundleBody[]).map(toBundleDoc) : [];
  const documents = documentRows(bundle);
  const docRow = documents?.docRow ?? {};
  const sections = toSections(body.sections, documents?.group ?? null);
  const allFields = flatten(sections);
  const drafts = Array.isArray(body.flags?.draft) ? (body.flags.draft as FlagBody[]) : [];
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
    // The round history is a separate endpoint (`/scrutiny/{id}/history/`), not wired yet;
    // the summary line the detail carries stands in for now.
    history: [],
    historySummary: text(round.summary),
    historyRound: num(round.number) || 1,
    // On a re-scrutiny, what the previous round sent back and how the advocate answered.
    returned: toReturnRound(
      body.flags?.raised_last_round,
      num(round.number) || 1,
      docRow,
      text(detailCase.advocate),
    ),
    // The optimistic-lock version the send-back sends back as `If-Match`, and the flags the
    // officer has drafted but not yet sent — so reopening the case resumes the work.
    workflowVersion: typeof body.workflow_version === "number" ? body.workflow_version : null,
    savedFlags: buildSavedFlags(drafts, docRow),
  };
}

export class HttpScrutinyRepository implements ScrutinyRepository {
  constructor(private readonly client: ApiClient = api) {}

  async listQueue({ tab, claimed, search }: ScrutinyQueueParams): Promise<ScrutinyQueuePage> {
    const body = await this.client.get<QueueBody>("scrutiny", {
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
      const body = await this.client.get<DetailBody>(`scrutiny/${encodeURIComponent(caseId)}`);
      return toScrutinyCase(body);
    } catch (error) {
      // A 404 is a real answer — no case has that id — not a failure to retry.
      if (isApiError(error) && error.kind === "http" && error.status === 404) return null;
      throw error;
    }
  }

  async startScrutiny(caseId: string): Promise<void> {
    await this.client.post(`scrutiny/${encodeURIComponent(caseId)}/start`);
  }

  async draftFlag(caseId: string, input: FlagDraft): Promise<SavedFlagMap> {
    const payload =
      input.target === "document"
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
    const created = await this.client.post<FlagBody[]>(
      `scrutiny/${encodeURIComponent(caseId)}/flags/`,
      payload,
    );
    return savedFlagsFromCreated(Array.isArray(created) ? created : []);
  }

  async raiseAgain(caseId: string, flagId: string, input: FlagRaiseAgain): Promise<SavedFlagMap> {
    const body: Record<string, unknown> = {};
    if (input.note !== undefined) body.note = input.note;
    if (input.reason !== undefined) body.reason_code = reasonCode(input.reason);
    const created = await this.client.post<FlagBody[]>(
      `scrutiny/${encodeURIComponent(caseId)}/flags/${encodeURIComponent(flagId)}/raise-again/`,
      body,
    );
    return savedFlagsFromCreated(Array.isArray(created) ? created : []);
  }

  async editFlag(caseId: string, flagId: string, input: FlagEdit): Promise<void> {
    const body: Record<string, unknown> = {};
    if (input.note !== undefined) body.note = input.note;
    if (input.reason !== undefined) body.reason_code = reasonCode(input.reason);
    await this.client.patch(
      `scrutiny/${encodeURIComponent(caseId)}/flags/${encodeURIComponent(flagId)}`,
      body,
    );
  }

  async withdrawFlag(caseId: string, flagId: string): Promise<void> {
    await this.client.delete(
      `scrutiny/${encodeURIComponent(caseId)}/flags/${encodeURIComponent(flagId)}`,
    );
  }

  async sendBack(caseId: string, expectedVersion: number | null): Promise<void> {
    await this.client.post(`scrutiny/${encodeURIComponent(caseId)}/send-back`, undefined, {
      // The optimistic lock: the detail's version, refused if the case moved under the
      // officer. The sandbox has no version, so `null` sends none.
      headers: expectedVersion !== null ? { "If-Match": String(expectedVersion) } : undefined,
    });
  }
}
