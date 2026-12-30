/**
 * The walkthrough sandbox: the demo fixture, read-only. Design owns this file.
 *
 * Nothing is stored, so nothing survives or needs a reset: every summons token opens
 * the one demo case.
 */

import type { CaseSummary } from "../content";
import { DEMO_SUMMONS_CASE } from "../fixtures";
import type { OnboardingRepository } from "./repository";

export class SandboxOnboardingRepository implements OnboardingRepository {
  async getSummonsCase(token: string): Promise<CaseSummary | undefined> {
    void token;
    return DEMO_SUMMONS_CASE;
  }
}
