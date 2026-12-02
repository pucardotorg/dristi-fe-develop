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
  FlatField,
  GroupIcon,
  QueueOwner,
  ScrutinyCase,
  SectionDef,
} from "../types";
import type { ScrutinyQueuePage, ScrutinyQueueParams, ScrutinyRepository } from "./repository";

const DASH = "—";
const BALLS: Ball[] = ["registry", "advocate", "closed"];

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
  document_id?: unknown;
  poor_scan?: unknown;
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
};

/** A filed value may arrive as a string, number or null; the row shows a string. */
function fieldValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  return typeof value === "string" ? value : String(value);
}

function toField(body: FieldBody): Field {
  const doc = text(body.source_document_id);
  return {
    id: text(body.ref),
    label: text(body.label),
    value: fieldValue(body.value),
    // The backend names the source document but cannot serve its content yet, so there
    // is a `doc` to point at but no `region`/`thumb` to show.
    ...(doc ? { doc } : {}),
  };
}

/**
 * The 4 tabs the workbench shows, and which of the backend's granular sections
 * (`scrutiny/ports.py` `SECTIONS`) fold into each as groups — the same shape the sandbox
 * builds in `caseFromDraft` (Parties, Case details, Evidence, Affidavit). The backend
 * sends up to 9 flat sections (Litigant, Advocate, Accused, Cheque, Legal demand notice,
 * Jurisdiction and limitation, Prayer, Witnesses, Documents); each becomes a group under
 * its tab. There is no affidavit section in the backend view yet, so that tab stays empty
 * (and is dropped) until there is.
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

function toBundleDoc(body: BundleBody): BundleDoc {
  return {
    id: text(body.document_id),
    name: text(body.name),
    kind: BUNDLE_KIND[text(body.kind)] ?? "scan",
    no: num(body.no),
    poorScan: body.poor_scan === true,
    // No `src`: the backend cannot serve the file yet, so the viewer shows the
    // "preview not available yet" state for this document.
  };
}

/**
 * Evidence › Documents, built from the bundle: one row per case document, linked to its
 * bundle page (`docrow`/`docRow`) so selecting it opens that document — which shows
 * "preview not available yet" until the backend can serve its content. The backend emits
 * no `DCM` field section, so this is where the officer sees the document list.
 */
function documentRows(bundle: BundleDoc[]): {
  group: FieldGroupDef;
  docRow: Record<string, string>;
} | null {
  if (!bundle.length) return null;
  const docRow: Record<string, string> = {};
  const fields: Field[] = bundle.map((doc) => {
    const rowId = `d-${doc.id}`;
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

/** The backend detail payload → the workbench's `ScrutinyCase`. */
function toScrutinyCase(body: DetailBody): ScrutinyCase {
  const detailCase = body.case ?? {};
  const round = body.round ?? {};
  const bundle = Array.isArray(body.bundle) ? (body.bundle as BundleBody[]).map(toBundleDoc) : [];
  const documents = documentRows(bundle);
  const sections = toSections(body.sections, documents?.group ?? null);
  const allFields = flatten(sections);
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
    docRow: documents?.docRow ?? {},
    checks: Array.isArray(body.checklist) ? (body.checklist as unknown[]).map(text) : [],
    // The round history is a separate endpoint (`/scrutiny/{id}/history/`), not wired yet;
    // the summary line the detail carries stands in for now.
    history: [],
    historySummary: text(round.summary),
    historyRound: num(round.number) || 1,
    returned: null,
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
}
