import assert from "node:assert/strict";
import { test } from "node:test";

import { ApiError, type ApiClient } from "@/lib/api";

import { HttpScrutinyRepository } from "./data/http";
import { SandboxScrutinyRepository } from "./data/sandbox";
import type { Ball } from "./types";

const BALLS: Ball[] = ["registry", "advocate", "closed"];

test("sandbox: every returned row sits in the fetched tab, counts cover all tabs", async () => {
  const repo = new SandboxScrutinyRepository();
  const page = await repo.listQueue({ tab: "registry", claimed: "anyone", search: "" });
  assert.ok(page.rows.every((row) => row.ball === "registry"));
  for (const ball of BALLS) assert.equal(typeof page.counts[ball], "number");
  // Anyone/no-search: the registry count is exactly the registry rows returned.
  assert.equal(page.counts.registry, page.rows.length);
});

test("sandbox: claimed=me returns only the signed-in officer's filings", async () => {
  const repo = new SandboxScrutinyRepository();
  const page = await repo.listQueue({ tab: "registry", claimed: "me", search: "" });
  assert.ok(page.rows.every((row) => row.self === true));
});

/** A fake client that records the path/query and returns a canned body. */
function fakeClient(body: unknown): {
  client: ApiClient;
  calls: { path: string; query: unknown }[];
} {
  const calls: { path: string; query: unknown }[] = [];
  const client = {
    get: async (path: string, options?: { query?: unknown }) => {
      calls.push({ path, query: options?.query });
      return body;
    },
  } as unknown as ApiClient;
  return { client, calls };
}

test("http: maps a backend row to a Filing", async () => {
  const { client } = fakeClient({
    counts: { registry: 2, advocate: 1, closed: 0 },
    results: [
      {
        case_id: "c-1",
        filing_number: "F/2026/001",
        parties: "X v. Y",
        case_type: { key: "CHEQUE_BOUNCE", label: "Cheque bounce" },
        stage_label: "Awaiting scrutiny",
        reason: "Random check",
        advocate: "Adv. K. Nair",
        with: { id: "u-1", name: "Biju B" },
        waiting_days: 4,
      },
    ],
  });
  const page = await new HttpScrutinyRepository(client).listQueue({
    tab: "registry",
    claimed: "anyone",
    search: "",
  });
  assert.deepEqual(page.counts, { registry: 2, advocate: 1, closed: 0 });
  assert.deepEqual(page.rows[0], {
    no: "F/2026/001",
    caseId: "c-1",
    parties: "X v. Y",
    type: "Cheque bounce",
    stage: "Awaiting scrutiny",
    ball: "registry",
    reason: "Random check",
    advocate: "Adv. K. Nair",
    who: "Biju B",
    days: 4,
    self: false,
  });
});

test("http: falls back to case id, dash for empty advocate/officer; maps claimed and omits empty search", async () => {
  const { client, calls } = fakeClient({
    counts: {},
    results: [
      { case_id: "c-9", filing_number: null, parties: "A v. B", with: null, advocate: null },
    ],
  });
  const page = await new HttpScrutinyRepository(client).listQueue({
    tab: "advocate",
    claimed: "unclaimed",
    search: "",
  });
  assert.equal(page.rows[0].no, "c-9");
  // `no` falls back to the case id, but `caseId` always carries it for the detail link.
  assert.equal(page.rows[0].caseId, "c-9");
  assert.equal(page.rows[0].advocate, "—");
  assert.equal(page.rows[0].who, "—");
  assert.equal(page.rows[0].ball, "advocate");
  // Missing counts default to 0.
  assert.deepEqual(page.counts, { registry: 0, advocate: 0, closed: 0 });
  // "unclaimed" maps to the backend's "unassigned"; an empty search is left off.
  assert.deepEqual(calls[0].query, { tab: "advocate", claimed: "unassigned", search: undefined });
});

test("http: maps the detail payload to a ScrutinyCase, no scan content on a backend doc", async () => {
  const { client } = fakeClient({
    case: {
      id: "11111111-1111-1111-1111-111111111111",
      filing_number: "F/2026/009",
      parties: "Asha R v. Biju B",
      submitted_at: "2026-07-04",
      advocate: "Adv. K. Nair",
    },
    round: { number: 2, summary: "2 rounds · 1 item open" },
    sections: [
      {
        id: "LIT",
        title: "Litigant details",
        groups: [
          {
            title: "Complainant details",
            fields: [{ ref: "lit.1.name", label: "Full name", value: "Asha R" }],
          },
        ],
      },
      {
        id: "CHQ",
        title: "Cheque details",
        groups: [
          {
            title: "Cheque 1",
            fields: [
              {
                ref: "cheque.1.number",
                label: "Cheque number",
                value: 123456,
                source_document_id: "22222222-2222-2222-2222-222222222222",
              },
            ],
          },
        ],
      },
      {
        id: "JUR",
        title: "Jurisdiction and limitation",
        groups: [
          {
            title: "Jurisdiction and limitation",
            fields: [{ ref: "jur.place", label: "Place", value: "Ahmedabad" }],
          },
        ],
      },
    ],
    bundle: [
      {
        no: 1,
        kind: "SCAN",
        name: "Cheque",
        document_id: "22222222-2222-2222-2222-222222222222",
        poor_scan: true,
      },
    ],
    checklist: ["Cheque amount matches the claim"],
  });

  const result = await new HttpScrutinyRepository(client).getCaseDetail("11111111");
  assert.ok(result, "a known case returns a ScrutinyCase");
  assert.equal(result.filing.caseId, "11111111-1111-1111-1111-111111111111");
  assert.equal(result.filing.no, "F/2026/009");
  assert.equal(result.party.complainant, "Asha R");
  assert.equal(result.party.accused, "Biju B");
  // The backend sections fold into the tabs: LIT → Parties; CHQ + JUR → Case details;
  // and the bundle builds Evidence › Documents (the backend sends no DCM field section).
  assert.deepEqual(
    result.sections.map((section) => section.title),
    ["Parties", "Case details", "Evidence"],
  );
  const caseDetails = result.sections.find((section) => section.id === "case");
  assert.ok(caseDetails, "a Case details tab is present");
  assert.deepEqual(
    caseDetails.groups.map((group) => group.title),
    ["Cheque 1", "Jurisdiction and limitation"],
  );
  // A non-string filed value is shown as a string.
  const chequeNumber = caseDetails.groups[0].fields[0];
  assert.equal(chequeNumber.value, "123456");
  assert.equal(chequeNumber.id, "cheque.1.number");
  // Evidence › Documents is built from the bundle, each row linked to its document.
  const evidence = result.sections.find((section) => section.id === "evid");
  assert.ok(evidence, "an Evidence tab is present");
  assert.equal(evidence.groups[0].title, "Documents");
  const docRow = evidence.groups[0].fields[0];
  assert.equal(docRow.label, "Cheque");
  assert.equal(docRow.docrow, "22222222-2222-2222-2222-222222222222");
  assert.equal(result.docRow["22222222-2222-2222-2222-222222222222"], docRow.id);
  // LIT + CHQ + JUR fields, plus the one document row.
  assert.equal(result.allFields.length, 4);
  // The bundle doc is named and marked, but carries no `src` — the backend cannot serve
  // its content yet, so the viewer shows "preview not available".
  assert.equal(result.bundle[0].id, "22222222-2222-2222-2222-222222222222");
  assert.equal(result.bundle[0].kind, "scan");
  assert.equal(result.bundle[0].poorScan, true);
  assert.equal(result.bundle[0].src, undefined);
  assert.deepEqual(result.checks, ["Cheque amount matches the claim"]);
  assert.equal(result.historyRound, 2);
});

test("http: party, prayer and affidavit fields read as text, under their tabs", async () => {
  const { client } = fakeClient({
    case: { id: "c-7", parties: "Asha R v. Biju B" },
    sections: [
      {
        id: "LIT",
        title: "Litigant",
        groups: [
          {
            title: "Complainant 1",
            fields: [
              { ref: "LIT-1[0]", label: "Party-in-person?", value: false },
              { ref: "LIT-2[0]", label: "Complainant type", value: "INSTITUTION" },
              { ref: "LIT-18a[0]", label: "CIN or PAN", value: "ABCDE1234F" },
              {
                ref: "LIT-21[0]",
                label: "Institution address",
                value: {
                  line1: "12 MG Road",
                  city: "Kochi",
                  district: "",
                  state: "Kerala",
                  pincode: "682001",
                  police_station: "Central",
                },
              },
            ],
          },
        ],
      },
      {
        id: "ACC",
        title: "Accused",
        groups: [
          {
            title: "Accused 1",
            fields: [
              {
                ref: "ACC-8[0]",
                label: "Addresses",
                value: [
                  { line1: "1 Beach Rd", city: "Kollam" },
                  { line1: "2 Hill St", city: "Kollam" },
                ],
              },
              { ref: "ACC-3[0]", label: "Age", value: null },
            ],
          },
        ],
      },
      {
        id: "ADV",
        title: "Advocate",
        groups: [
          {
            title: "Advocate 1",
            fields: [{ ref: "ADV-2[0]", label: "Advocate for", value: ["Asha R", "Ravi K"] }],
          },
        ],
      },
      {
        id: "PRY",
        title: "Prayer",
        groups: [
          {
            title: "Prayer",
            fields: [{ ref: "PRY-3", label: "Final relief", value: "Convict the accused." }],
          },
        ],
      },
      {
        id: "AFF",
        title: "Affidavit",
        groups: [
          {
            title: "Affidavit",
            fields: [{ ref: "PRY-4", label: "Affidavit", value: "I, Asha R, state…" }],
          },
        ],
      },
    ],
    bundle: [],
  });

  const result = await new HttpScrutinyRepository(client).getCaseDetail("c-7");
  assert.ok(result);
  // The affidavit has a section of its own now, so its tab appears.
  assert.deepEqual(
    result.sections.map((section) => section.title),
    ["Parties", "Case details", "Affidavit"],
  );
  // Each party is its own group under Parties.
  const parties = result.sections.find((section) => section.id === "party");
  assert.deepEqual(
    parties?.groups.map((group) => group.title),
    ["Complainant 1", "Accused 1", "Advocate 1"],
  );
  const value = (ref: string) => result.fieldById[ref]?.value;
  assert.equal(value("LIT-1[0]"), "No");
  assert.equal(value("LIT-2[0]"), "Institution");
  assert.equal(value("LIT-21[0]"), "12 MG Road, Kochi, Kerala, 682001");
  assert.equal(value("ACC-8[0]"), "1 Beach Rd, Kollam; 2 Hill St, Kollam");
  assert.equal(value("ACC-3[0]"), "");
  assert.equal(value("ADV-2[0]"), "Asha R; Ravi K");
  // A CIN or PAN reads as an identifier; prayer and affidavit text as prose.
  assert.equal(result.fieldById["LIT-18a[0]"]?.ident, true);
  assert.equal(result.fieldById["PRY-3"]?.long, true);
  assert.equal(result.fieldById["PRY-4"]?.long, true);
  assert.equal(result.fieldById["PRY-4"]?.sectionId, "aff");
});

test("http: a generated bundle document is readable but has no Documents row", async () => {
  const { client } = fakeClient({
    case: { id: "c-8", parties: "A v. B" },
    sections: [],
    bundle: [
      { no: 1, kind: "GENERATED", name: "Complaint", document_id: null, page: 1 },
      { no: 2, kind: "GENERATED", name: "Affidavit", document_id: null, page: 4 },
      { no: 3, kind: "SCAN", name: "Cheque", document_id: DOC_ID, page: null, poor_scan: false },
    ],
  });

  const result = await new HttpScrutinyRepository(client).getCaseDetail("c-8");
  assert.ok(result);
  // Generated documents are keyed by their bundle number: unique, and never a key of the
  // hand-authored showcase pages.
  assert.deepEqual(
    result.bundle.map((doc) => [doc.id, doc.kind]),
    [
      ["generated-1", "generated"],
      ["generated-2", "generated"],
      [DOC_ID, "scan"],
    ],
  );
  // Only the upload gets a row: a generated document cannot be flagged (E09013).
  const evidence = result.sections.find((section) => section.id === "evid");
  assert.deepEqual(
    evidence?.groups[0].fields.map((field) => field.docrow),
    [DOC_ID],
  );
  assert.deepEqual(Object.keys(result.docRow), [DOC_ID]);
});

test("http: a 404 from the detail endpoint is not found, not an error", async () => {
  const client = {
    get: async () => {
      throw new ApiError({ kind: "http", status: 404, message: "Not found." });
    },
  } as unknown as ApiClient;
  assert.equal(await new HttpScrutinyRepository(client).getCaseDetail("nope"), null);
});

const DOC_ID = "22222222-2222-2222-2222-222222222222";

test("http: the detail carries the draft flags and version for the write path", async () => {
  const { client } = fakeClient({
    case: { id: "c-9", parties: "A v. B" },
    round: { number: 1 },
    sections: [
      {
        id: "CHQ",
        title: "Cheque details",
        groups: [
          { title: "Cheque 1", fields: [{ ref: "cheque.1.number", label: "No.", value: "1" }] },
        ],
      },
    ],
    bundle: [{ no: 1, kind: "SCAN", name: "Cheque", document_id: DOC_ID, poor_scan: false }],
    checklist: [],
    workflow_version: 7,
    flags: {
      draft: [
        {
          id: "flag-a",
          target_type: "FIELD",
          target_ref: "cheque.1.number",
          note: "Wrong number",
          reason_code: "",
          linked_flag: "flag-b",
        },
        {
          id: "flag-b",
          target_type: "DOCUMENT",
          target_ref: DOC_ID,
          note: "",
          reason_code: "BLURRY_UNREADABLE",
          linked_flag: "flag-a",
        },
      ],
    },
  });

  const result = await new HttpScrutinyRepository(client).getCaseDetail("c-9");
  assert.ok(result);
  assert.equal(result.workflowVersion, 7);
  const saved = result.savedFlags ?? {};
  // The field flag by its ref; its reason stays null, its linked row points at the document.
  assert.equal(saved["cheque.1.number"]?.flagId, "flag-a");
  assert.equal(saved["cheque.1.number"]?.flag.comment, "Wrong number");
  assert.equal(saved["cheque.1.number"]?.flag.reason, null);
  assert.equal(saved["cheque.1.number"]?.flag.linkedTo, `d-${DOC_ID}`);
  // The document flag by its Documents row; its reason code maps back to the composer label.
  assert.equal(saved[`d-${DOC_ID}`]?.flagId, "flag-b");
  assert.equal(saved[`d-${DOC_ID}`]?.flag.reason, "Blurry / unreadable");
  assert.equal(saved[`d-${DOC_ID}`]?.flag.linkedFrom, "cheque.1.number");
});

/** A client that records each write's method, path, body and options, and returns `result`. */
function recordingClient(result: unknown = {}) {
  const calls: { method: string; path: string; body?: unknown; options?: { headers?: unknown } }[] =
    [];
  const write =
    (method: string) => async (path: string, body?: unknown, options?: { headers?: unknown }) => {
      calls.push({ method, path, body, options });
      return result;
    };
  const client = {
    get: async (path: string) => {
      calls.push({ method: "GET", path });
      return result;
    },
    post: write("POST"),
    patch: write("PATCH"),
    delete: async (path: string, options?: { headers?: unknown }) => {
      calls.push({ method: "DELETE", path, options });
      return result;
    },
  } as unknown as ApiClient;
  return { client, calls };
}

test("http: startScrutiny posts to the start endpoint", async () => {
  const { client, calls } = recordingClient();
  await new HttpScrutinyRepository(client).startScrutiny("c1");
  assert.deepEqual([calls[0].method, calls[0].path], ["POST", "scrutiny/c1/start"]);
});

test("http: draftFlag posts the field with its document issue and maps the created ids", async () => {
  const created = [
    {
      id: "nf",
      target_type: "FIELD",
      target_ref: "cheque.1.number",
      note: "bad",
      reason_code: "",
      linked_flag: "nd",
    },
    {
      id: "nd",
      target_type: "DOCUMENT",
      target_ref: "doc-x",
      note: "blurry",
      reason_code: "BLURRY_UNREADABLE",
      linked_flag: "nf",
    },
  ];
  const { client, calls } = recordingClient(created);
  const saved = await new HttpScrutinyRepository(client).draftFlag("c1", {
    target: "field",
    ref: "cheque.1.number",
    note: "bad",
    reason: null,
    documentIssue: { documentId: "doc-x", reason: "Blurry / unreadable", note: "blurry" },
  });
  assert.equal(calls[0].path, "scrutiny/c1/flags/");
  assert.deepEqual(calls[0].body, {
    target_type: "FIELD",
    target_ref: "cheque.1.number",
    note: "bad",
    document_issue: { document_id: "doc-x", reason_code: "BLURRY_UNREADABLE", note: "blurry" },
  });
  assert.equal(saved["cheque.1.number"]?.flagId, "nf");
  assert.equal(saved["cheque.1.number"]?.flag.linkedTo, "d-doc-x");
  assert.equal(saved["d-doc-x"]?.flagId, "nd");
  assert.equal(saved["d-doc-x"]?.flag.reason, "Blurry / unreadable");
});

test("http: draftFlag on a document row posts a DOCUMENT target with its reason code", async () => {
  const { client, calls } = recordingClient([
    {
      id: "d1",
      target_type: "DOCUMENT",
      target_ref: "doc-x",
      note: "",
      reason_code: "PAGE_MISSING",
      linked_flag: null,
    },
  ]);
  await new HttpScrutinyRepository(client).draftFlag("c1", {
    target: "document",
    ref: "doc-x",
    note: "",
    reason: "Page missing",
    documentIssue: null,
  });
  assert.deepEqual(calls[0].body, {
    target_type: "DOCUMENT",
    target_ref: "doc-x",
    note: "",
    reason_code: "PAGE_MISSING",
  });
});

test("http: editFlag patches note and reason; withdrawFlag deletes", async () => {
  const edit = recordingClient();
  await new HttpScrutinyRepository(edit.client).editFlag("c1", "f2", {
    note: "fix",
    reason: "Wrong document",
  });
  assert.deepEqual([edit.calls[0].method, edit.calls[0].path], ["PATCH", "scrutiny/c1/flags/f2"]);
  assert.deepEqual(edit.calls[0].body, { note: "fix", reason_code: "WRONG_DOCUMENT" });

  const noteOnly = recordingClient();
  await new HttpScrutinyRepository(noteOnly.client).editFlag("c1", "f2", { note: "just the note" });
  assert.deepEqual(noteOnly.calls[0].body, { note: "just the note" });

  const del = recordingClient();
  await new HttpScrutinyRepository(del.client).withdrawFlag("c1", "f2");
  assert.deepEqual([del.calls[0].method, del.calls[0].path], ["DELETE", "scrutiny/c1/flags/f2"]);
});

test("http: sendBack sends If-Match only when a version is given", async () => {
  const withVersion = recordingClient();
  await new HttpScrutinyRepository(withVersion.client).sendBack("c1", 7);
  assert.deepEqual(
    [withVersion.calls[0].method, withVersion.calls[0].path],
    ["POST", "scrutiny/c1/send-back"],
  );
  assert.deepEqual(withVersion.calls[0].options?.headers, { "If-Match": "7" });

  const noVersion = recordingClient();
  await new HttpScrutinyRepository(noVersion.client).sendBack("c1", null);
  assert.equal(noVersion.calls[0].options?.headers, undefined);
});

test("sandbox: a flag persists, its linked document rides along, and send-back needs one", async () => {
  const repo = new SandboxScrutinyRepository();
  const saved = await repo.draftFlag("sbx-a", {
    target: "field",
    ref: "f.1",
    note: "wrong",
    reason: null,
    documentIssue: { documentId: "doc-1", reason: "Blurry / unreadable", note: "" },
  });
  // The field and its linked document both come back, cross-linked.
  assert.equal(saved["f.1"]?.flag.linkedTo, "d-doc-1");
  assert.equal(saved["d-doc-1"]?.flag.linkedFrom, "f.1");

  // A field flag with no note is refused, like the backend.
  await assert.rejects(
    repo.draftFlag("sbx-b", {
      target: "field",
      ref: "f.2",
      note: "  ",
      reason: null,
      documentIssue: null,
    }),
  );
  // Nothing drafted yet on this case: send-back is refused.
  await assert.rejects(repo.sendBack("sbx-empty", null));
  // The case with a draft sends back cleanly.
  await repo.sendBack("sbx-a", null);
});

test("http: a re-scrutiny's previous send-back becomes the returned round", async () => {
  const NEW_DOC = "33333333-3333-3333-3333-333333333333";
  const answer = (kind: string, at: string, extra: Record<string, unknown> = {}) => ({
    kind,
    note: "",
    value_after: null,
    document_id: null,
    responded_at: at,
    contested: kind === "EXPLAINED",
    ...extra,
  });
  const { client } = fakeClient({
    case: { id: "c-r", parties: "A v. B", advocate: "Adv. K. Nair" },
    round: { number: 2, summary: "2 rounds" },
    sections: [
      {
        id: "CHQ",
        title: "Cheque",
        groups: [
          {
            title: "Cheque 1",
            fields: [
              { ref: "CHQ-1[0]", label: "Date on cheque", value: "2026-05-14" },
              { ref: "CHQ-3[0]", label: "Amount", value: 50000 },
              { ref: "CHQ-9[0]", label: "Date of return", value: "2026-05-20" },
            ],
          },
        ],
      },
    ],
    bundle: [{ no: 1, kind: "SCAN", name: "Cheque", document_id: NEW_DOC, poor_scan: false }],
    flags: {
      draft: [],
      raised_last_round: [
        {
          id: "p-date",
          target_type: "FIELD",
          target_ref: "CHQ-1[0]",
          note: "Date reads 15 May.",
          value_at_flag: "2026-05-13",
          responses: [answer("CORRECTED", "2026-06-09T11:00:00+05:30")],
          raised_again_flag_id: null,
        },
        {
          id: "p-amt",
          target_type: "FIELD",
          target_ref: "CHQ-3[0]",
          note: "Amount differs.",
          value_at_flag: 50000,
          // Explained, then a later answer: the latest stands.
          responses: [
            answer("CORRECTED", "2026-06-08T10:00:00+05:30"),
            answer("EXPLAINED", "2026-06-09T10:00:00+05:30", { note: "Matches the cheque." }),
          ],
          raised_again_flag_id: null,
        },
        {
          id: "p-doc",
          target_type: "DOCUMENT",
          target_ref: DOC_ID, // the upload that was flagged; since replaced
          target_label: "Cheque",
          note: "Blurry.",
          value_at_flag: null,
          responses: [answer("REUPLOADED", "2026-06-07T10:00:00+05:30", { document_id: NEW_DOC })],
          raised_again_flag_id: null,
        },
        // A date the chain marked, answered with its source: no answer of its own.
        {
          id: "p-chain",
          target_type: "FIELD",
          target_ref: "CHQ-9[0]",
          note: "",
          auto_marked_by: "p-date",
          responses: [],
        },
        // An oath has no row in the workbench.
        {
          id: "p-oath",
          target_type: "OATH",
          target_ref: "oath-1",
          responses: [answer("WILL_RERECORD", "2026-06-09T12:00:00+05:30")],
        },
      ],
    },
  });

  const result = await new HttpScrutinyRepository(client).getCaseDetail("c-r");
  assert.ok(result?.returned, "a re-scrutiny carries its returned round");
  assert.equal(result.returned.round, 2);
  // Resubmitted on the day of the latest answer, by the case's advocate.
  assert.equal(result.returned.resubmitted, "9 Jun 2026");
  assert.equal(result.returned.resubmittedBy, "Adv. K. Nair");
  assert.deepEqual(result.returned.items, [
    {
      fieldId: "CHQ-1[0]",
      note: "Date reads 15 May.",
      was: "2026-05-13",
      answer: "edited",
      answered: "9 Jun 2026",
      flagId: "p-date",
    },
    {
      fieldId: "CHQ-3[0]",
      note: "Amount differs.",
      was: "50000",
      answer: "kept",
      reason: "Matches the cheque.",
      answered: "9 Jun 2026",
      flagId: "p-amt",
    },
    // The re-uploaded document sits on the upload now on the case.
    {
      fieldId: `d-${NEW_DOC}`,
      note: "Blurry.",
      was: "Cheque",
      answer: "replaced",
      answered: "7 Jun 2026",
      flagId: "p-doc",
    },
  ]);
});

test("http: a first scrutiny has no returned round", async () => {
  const { client } = fakeClient({
    case: { id: "c-f", parties: "A v. B" },
    sections: [],
    bundle: [],
    flags: { draft: [], raised_last_round: [] },
  });
  const result = await new HttpScrutinyRepository(client).getCaseDetail("c-f");
  assert.equal(result?.returned, null);
});

test("http: raiseAgain posts to the flag's raise-again endpoint and maps what it created", async () => {
  const created = [
    {
      id: "d1",
      target_type: "FIELD",
      target_ref: "CHQ-8[0]",
      note: "Still wrong",
      reason_code: "",
    },
    // A date raised again marks its downstream date again.
    { id: "d2", target_type: "FIELD", target_ref: "CHQ-9[0]", note: "", reason_code: "" },
  ];
  const { client, calls } = recordingClient(created);
  const saved = await new HttpScrutinyRepository(client).raiseAgain("c1", "prev-1", {
    note: "Still wrong",
  });
  assert.equal(calls[0].method, "POST");
  assert.equal(calls[0].path, "scrutiny/c1/flags/prev-1/raise-again/");
  assert.deepEqual(calls[0].body, { note: "Still wrong" });
  assert.deepEqual(Object.keys(saved), ["CHQ-8[0]", "CHQ-9[0]"]);
  assert.equal(saved["CHQ-8[0]"]?.flagId, "d1");
});

test("http: raiseAgain on a document sends its reason as the backend code", async () => {
  const { client, calls } = recordingClient([]);
  await new HttpScrutinyRepository(client).raiseAgain("c1", "prev-d", {
    note: "",
    reason: "Wrong document",
  });
  assert.deepEqual(calls[0].body, { note: "", reason_code: "WRONG_DOCUMENT" });
});
