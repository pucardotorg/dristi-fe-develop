/**
 * The walkthrough sandbox: the demo fixture, read-only. Design owns this file.
 *
 * Nothing is stored, so nothing survives or needs a reset: a summons token
 * opens the demo cheque case, and one with 848 in it the demo PSS Act case.
 */

import type { CaseSummary } from "../content";
import { DEMO_SUMMONS_CASE, DEMO_SUMMONS_CASE_PSS } from "../fixtures";
import type { OnboardingRepository } from "./repository";

export class SandboxOnboardingRepository implements OnboardingRepository {
  async getSummonsCase(token: string): Promise<CaseSummary | undefined> {
    return token.includes("848") ? DEMO_SUMMONS_CASE_PSS : DEMO_SUMMONS_CASE;
  }
}
