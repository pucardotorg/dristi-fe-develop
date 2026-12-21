/**
 * Someone opening a sign-in page (`/`, `/citizen`) who is still signed in: closed the tab
 * and came back, or opened the site from a bookmark. They should land on their home, not
 * be asked to sign in again.
 *
 * The sign-in hint in this browser (`PROFILE_ROLE_KEY`) only says they signed in once; the
 * backend cookie may have expired since, and an expired person sent to their home would
 * find every call failing. So the hint alone is not enough: `GET /users/me` answers
 * whether the session is still good.
 *
 * - no hint: `signed-out`, and no backend call;
 * - the backend knows them: `valid`, open their home;
 * - the backend says the session is gone (401/403): `expired`, the stale hint is cleared
 *   and the sign-in page shows;
 * - the backend could not be reached or failed: `unknown`, the sign-in page shows and the
 *   hint stays, so a short outage does not sign anyone out.
 *
 * The sandbox keeps its session in memory only, so after a reload `GET /users/me` always
 * says "expired" there. With `trustHint` the hint is taken as it stands, the same way
 * `RequireSignIn` takes it.
 */

import { isAuthError } from "./errors";

export type ReturningSession = "signed-out" | "valid" | "expired" | "unknown";

export type ReturningSessionCheck = {
  /** Whether this browser holds the sign-in hint. */
  hasHint: boolean;
  /** Take the hint without asking the backend (sandbox sign-in). */
  trustHint: boolean;
  /** `GET /users/me`: resolves while the session is good, rejects otherwise. */
  getCurrentAccount: () => Promise<unknown>;
};

export async function checkReturningSession({
  hasHint,
  trustHint,
  getCurrentAccount,
}: ReturningSessionCheck): Promise<ReturningSession> {
  if (!hasHint) return "signed-out";
  if (trustHint) return "valid";
  try {
    await getCurrentAccount();
    return "valid";
  } catch (error) {
    return isAuthError(error) && error.code === "session-expired" ? "expired" : "unknown";
  }
}
