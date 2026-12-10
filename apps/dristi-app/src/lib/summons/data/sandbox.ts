/**
 * The summons sandbox: the demo case, read-only. Design owns this file.
 *
 * A plain object, so it also works in server components (the summons renders on the
 * server). Nothing is stored, so nothing needs a reset.
 */

import { SUMMONS_FACTS, type SummonsFacts } from "../content";
import type { SummonsRepository } from "./repository";

export class SandboxSummonsRepository implements SummonsRepository {
  async getSummons(token?: string): Promise<SummonsFacts> {
    void token;
    return SUMMONS_FACTS;
  }
}
