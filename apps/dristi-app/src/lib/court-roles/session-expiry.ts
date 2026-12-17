import { isApiError } from "@/lib/api";

/**
 * Whether a backend failure means the session cookie is no longer valid.
 *
 * The court session kept in the browser (`lib/employee/session.ts`) survives reloads and
 * new tabs, but the backend's session cookie has its own lifetime. When the cookie has
 * expired (or was ended from another tab), the rail would still show the person as signed
 * in while every call fails. Django's session auth answers an unauthenticated call with
 * 401 or 403, so both read as "sign in again" on the court-roles read. A network failure
 * or timeout says nothing about the session and never counts.
 */
export function isSessionGone(error: unknown): boolean {
  return (
    isApiError(error) && error.kind === "http" && (error.status === 401 || error.status === 403)
  );
}
