/**
 * The scrutiny queue without a backend — for `npm run dev:sandbox` and design review.
 * Design owns this file. It answers from the demo fixtures (`../fixtures`), reusing the
 * same selectors the screen used to call directly (`../queue`), so the sandbox filters
 * exactly as the backend does: claimed and search first, then the count per tab, then
 * the chosen tab's rows.
 */

import { browserCourt } from "@/lib/court/browser";
import { courtProfile } from "@/lib/court/profiles";

import { scrutinyCaseFor } from "../case";
import { QUEUE } from "../fixtures";
import { filterQueue } from "../queue";
import type { Ball, ScrutinyCase } from "../types";

import type { ScrutinyQueuePage, ScrutinyQueueParams, ScrutinyRepository } from "./repository";

const BALLS: Ball[] = ["registry", "advocate", "closed"];

export class SandboxScrutinyRepository implements ScrutinyRepository {
  async listQueue({ tab, claimed, search }: ScrutinyQueueParams): Promise<ScrutinyQueuePage> {
    // Count every tab under the same claimed/search filter, the way the backend's
    // TabCountPagination does; `countByBall` here counts the already-filtered list.
    const counts = Object.fromEntries(
      BALLS.map((ball) => [ball, filterQueue(QUEUE, ball, claimed, search).length]),
    ) as Record<Ball, number>;
    return { rows: filterQueue(QUEUE, tab, claimed, search), counts };
  }

  async getCaseDetail(caseId: string): Promise<ScrutinyCase | null> {
    // The showcase, assembled from fixtures: the hand-authored case keeps its real scans
    // and the rest derive from their queue row. `signing` is the selected court's, which
    // decides whether the affidavit is read with its oath.
    const signing = courtProfile(browserCourt()).signing;
    return scrutinyCaseFor(caseId, signing) ?? null;
  }
}
