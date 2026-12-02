/**
 * Data contract for court sign-in and the court identity behind it.
 *
 * Shared by both teams and only grows: add methods, never rename or remove one that
 * `http.ts` already implements. The sandbox (`sandbox.ts`) answers from demo accounts;
 * engineering's `http.ts` answers from the backend. `index.ts` picks one by
 * `NEXT_PUBLIC_DATA_SOURCE`.
 */

import type { CourtIdentity } from "../types";

export interface CourtRolesRepository {
  /**
   * Sign a court user in and return who they are and the courts they may work in —
   * `POST /sessions/` then `GET /court-roles/me/`. On success the session cookie and
   * CSRF token are set for every later call. Rejects with an `AuthError` (from
   * `@/lib/auth`) on bad credentials or an unreachable backend.
   *
   * `mobile` is the 10 national digits the screen collects; the implementation adds the
   * country code. No establishment id is passed — the backend answers for whoever the
   * session belongs to.
   */
  signIn(mobile: string, password: string): Promise<CourtIdentity>;
}
