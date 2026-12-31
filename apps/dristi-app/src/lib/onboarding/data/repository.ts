/**
 * Data contract for the summons walkthrough (`/join/<token>`).
 *
 * Shared by both teams and only grows: add methods, never rename or remove one that
 * `http.ts` already implements. The sandbox (`sandbox.ts`) answers every method from
 * the demo fixture; engineering's `http.ts` answers them from the backend as it is
 * connected. `index.ts` picks one by `NEXT_PUBLIC_DATA_SOURCE`.
 */

import type { CaseSummary } from "../content";

export interface OnboardingRepository {
  /** The case a summons link points to, summary only, before anyone signs in.
   *  Undefined when the token matches no case (expired, or not yet in CIS). */
  getSummonsCase(token: string): Promise<CaseSummary | undefined>;
}
