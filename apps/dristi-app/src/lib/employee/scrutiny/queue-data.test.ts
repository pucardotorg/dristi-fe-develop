import assert from "node:assert/strict";
import { test } from "node:test";

import type { ApiClient } from "@/lib/api";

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
  assert.equal(page.rows[0].advocate, "—");
  assert.equal(page.rows[0].who, "—");
  assert.equal(page.rows[0].ball, "advocate");
  // Missing counts default to 0.
  assert.deepEqual(page.counts, { registry: 0, advocate: 0, closed: 0 });
  // "unclaimed" maps to the backend's "unassigned"; an empty search is left off.
  assert.deepEqual(calls[0].query, { tab: "advocate", claimed: "unassigned", search: undefined });
});
