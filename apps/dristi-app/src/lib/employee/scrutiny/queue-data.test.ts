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

test("http: a 404 from the detail endpoint is not found, not an error", async () => {
  const client = {
    get: async () => {
      throw new ApiError({ kind: "http", status: 404, message: "Not found." });
    },
  } as unknown as ApiClient;
  assert.equal(await new HttpScrutinyRepository(client).getCaseDetail("nope"), null);
});
