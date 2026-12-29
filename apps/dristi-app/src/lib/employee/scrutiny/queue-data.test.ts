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
  // The 9 backend sections fold into the tabs: LIT → Parties; CHQ + JUR → Case details;
  // and the bundle builds Evidence › Documents (the backend sends no DCM field section).
  assert.deepEqual(
    result.sections.map((section) => section.title),
    ["Parties", "Case details", "Evidence"],
  );
  const caseDetails = result.sections.find((section) => section.id === "case");
  assert.ok(caseDetails, "a Case details tab is present");
  assert.deepEqual(
    caseDetails.groups.map((group) => group.title),
    // Each section is also offered to flag as a whole, after its own groups.
    [
      "Cheque 1",
      "Cheque details: whole section",
      "Jurisdiction and limitation",
      "Jurisdiction and limitation: whole section",
    ],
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
  // LIT + CHQ + JUR fields, a whole-section row for each of the three, and the document row.
  assert.equal(result.allFields.length, 7);
  // The bundle doc is named and marked, but carries no `src` — the backend cannot serve
  // its content yet, so the viewer shows "preview not available".
  assert.equal(result.bundle[0].id, "22222222-2222-2222-2222-222222222222");
  assert.equal(result.bundle[0].kind, "scan");
  assert.equal(result.bundle[0].poorScan, true);
  assert.equal(result.bundle[0].src, undefined);
  assert.deepEqual(result.checks, ["Cheque amount matches the claim"]);
  assert.equal(result.historyRound, 2);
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
  assert.deepEqual([calls[0].method, calls[0].path], ["POST", "scrutiny/cases/c1/start"]);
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
  assert.equal(calls[0].path, "scrutiny/cases/c1/flags/");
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
  assert.deepEqual(
    [edit.calls[0].method, edit.calls[0].path],
    ["PATCH", "scrutiny/cases/c1/flags/f2"],
  );
  assert.deepEqual(edit.calls[0].body, { note: "fix", reason_code: "WRONG_DOCUMENT" });

  const noteOnly = recordingClient();
  await new HttpScrutinyRepository(noteOnly.client).editFlag("c1", "f2", { note: "just the note" });
  assert.deepEqual(noteOnly.calls[0].body, { note: "just the note" });

  const del = recordingClient();
  await new HttpScrutinyRepository(del.client).withdrawFlag("c1", "f2");
  assert.deepEqual(
    [del.calls[0].method, del.calls[0].path],
    ["DELETE", "scrutiny/cases/c1/flags/f2"],
  );
});

test("http: sendBack sends If-Match only when a version is given", async () => {
  const withVersion = recordingClient();
  await new HttpScrutinyRepository(withVersion.client).sendBack("c1", 7);
  assert.deepEqual(
    [withVersion.calls[0].method, withVersion.calls[0].path],
    ["POST", "scrutiny/cases/c1/send-back"],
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

test("http: shows a yes/no answer as Yes or No, and a police station beside its own address", async () => {
  const { client } = fakeClient({
    case: { id: "c1", parties: "A v. B" },
    round: { number: 1 },
    sections: [
      {
        id: "ACC",
        title: "Accused",
        groups: [
          {
            title: "Accused 1",
            fields: [
              { ref: "ACC-24[0]", label: "Resides within jurisdiction?", value: false },
              { ref: "ACC-13[0]", label: "Police stations", value: [null, "Fort"] },
            ],
          },
        ],
      },
    ],
    bundle: [],
    flags: { draft: [], raised_last_round: [] },
    paper_upload: { reason: "OTP_NOT_RECEIVED", reason_note: "", given_at: "2026-07-04T10:00:00Z" },
  });
  const result = await new HttpScrutinyRepository(client).getCaseDetail("c1");
  assert.equal(result?.fieldById["ACC-24[0]"]?.value, "No");
  assert.equal(result?.fieldById["ACC-13[0]"]?.value, "—\nFort");
  const paper = result?.fieldById["aff-paper-reason"];
  assert.match(paper?.value ?? "", /The OTP didn't arrive/);
  assert.equal(paper?.flaggable, false);
});

test("http: shows every mobile number and email of an accused on its own line", async () => {
  const { client } = fakeClient({
    case: { id: "c2", parties: "A v. B" },
    round: { number: 1 },
    sections: [
      {
        id: "ACC",
        title: "Accused",
        groups: [
          {
            title: "Accused 1",
            fields: [
              {
                ref: "ACC-6[0]",
                label: "Mobile number",
                value: ["+919900000001", "+919900000002"],
              },
              { ref: "ACC-7[0]", label: "Email address", value: ["a@one.in"] },
            ],
          },
        ],
      },
    ],
    bundle: [],
    flags: { draft: [], raised_last_round: [] },
  });
  const result = await new HttpScrutinyRepository(client).getCaseDetail("c2");
  assert.equal(result?.fieldById["ACC-6[0]"]?.value, "+919900000001\n+919900000002");
  assert.equal(result?.fieldById["ACC-7[0]"]?.value, "a@one.in");
});

test("http: shows a filed date and amount as the complaint prints them", async () => {
  const { client } = fakeClient({
    case: { id: "c3", parties: "A v. B" },
    round: { number: 1 },
    sections: [
      {
        id: "CHQ",
        title: "Cheque",
        groups: [
          {
            title: "Cheque 1",
            fields: [
              { ref: "CHQ-1[0]", label: "Date on cheque", value: "2025-01-15" },
              { ref: "CHQ-2[0]", label: "Amount", value: 450000 },
            ],
          },
        ],
      },
    ],
    bundle: [],
    flags: { draft: [], raised_last_round: [] },
  });
  const result = await new HttpScrutinyRepository(client).getCaseDetail("c3");
  assert.equal(result?.fieldById["CHQ-1[0]"]?.value, "15 January 2025");
  assert.match(result?.fieldById["CHQ-2[0]"]?.value ?? "", /^₹4,50,000/);
});

test("http: says a field the filing has no value for is not provided", async () => {
  const { client } = fakeClient({
    case: { id: "c4", parties: "A v. B" },
    round: { number: 1 },
    sections: [
      {
        id: "LIT",
        title: "Complainant",
        groups: [
          {
            title: "Complainant 1",
            fields: [
              { ref: "LIT-6[0]", label: "Email address", value: null },
              { ref: "LIT-4[0]", label: "Full name", value: "Asha" },
            ],
          },
        ],
      },
    ],
    bundle: [],
    flags: { draft: [], raised_last_round: [] },
  });
  const result = await new HttpScrutinyRepository(client).getCaseDetail("c4");
  assert.equal(result?.fieldById["LIT-6[0]"]?.value, "Not provided");
  assert.equal(result?.fieldById["LIT-4[0]"]?.value, "Asha");
});

test("http: offers each section to flag as a whole, and sends and reads it as a section flag", async () => {
  const posted: unknown[] = [];
  const body = {
    case: { id: "c5", parties: "A v. B" },
    round: { number: 1 },
    sections: [
      {
        id: "LDN",
        title: "Legal demand notice",
        groups: [
          { title: "Notice 1", fields: [{ ref: "LDN-2[0]", label: "Dispatch", value: "" }] },
        ],
      },
    ],
    bundle: [],
    flags: {
      draft: [
        { id: "f-1", target_type: "SECTION", target_ref: "LDN", note: "Add the second notice" },
      ],
      raised_last_round: [],
    },
  };
  const client = {
    get: async () => body,
    post: async (_path: string, payload: unknown) => {
      posted.push(payload);
      return [{ id: "f-2", target_type: "SECTION", target_ref: "CHQ", note: "Check" }];
    },
  } as unknown as ApiClient;
  const repo = new HttpScrutinyRepository(client);
  const result = await repo.getCaseDetail("c5");
  assert.equal(result?.fieldById["section:LDN"]?.label, "Whole section");
  assert.equal(result?.savedFlags?.["section:LDN"]?.flag.comment, "Add the second notice");
  const saved = await repo.draftFlag("c5", {
    target: "field",
    ref: "section:CHQ",
    note: "Check",
    reason: null,
    documentIssue: null,
  });
  assert.deepEqual(posted[0], { target_type: "SECTION", target_ref: "CHQ", note: "Check" });
  assert.equal(saved["section:CHQ"]?.flagId, "f-2");
});
