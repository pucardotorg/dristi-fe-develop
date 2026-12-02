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

import { api, type ApiClient } from "@/lib/api";

import type { Ball, Filing, QueueOwner } from "../types";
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
}
