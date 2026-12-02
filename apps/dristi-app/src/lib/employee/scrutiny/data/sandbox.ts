/**
 * The scrutiny queue without a backend — for `npm run dev:sandbox` and design review.
 * Design owns this file. It answers from the demo fixtures (`../fixtures`), reusing the
 * same selectors the screen used to call directly (`../queue`), so the sandbox filters
 * exactly as the backend does: claimed and search first, then the count per tab, then
 * the chosen tab's rows.
 */

import { QUEUE } from "../fixtures";
import { filterQueue } from "../queue";
import type { Ball } from "../types";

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
}
