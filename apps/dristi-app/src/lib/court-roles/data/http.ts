/**
 * Court sign-in against the DRISTI backend. Engineering owns this file.
 *
 *   signIn   POST /sessions/        { mobile_number, password }        → session cookie
 *            GET  /court-roles/me/   the caller's establishments + actions (spec 0029 §9.2)
 *            GET  /users/me/         the display name (best effort; cosmetic)
 *
 * The session is a cookie the browser keeps; the API client (`@/lib/api`) sends it, and
 * the CSRF token the backend sets at sign-in, on every later call. This file translates
 * the backend's shapes into `CourtIdentity` and its failures into `AuthError` codes, so
 * no screen reads a status code.
 *
 * It reaches `POST /sessions` directly rather than through `@/lib/auth` so the court
 * data source stays independent of the auth source: a build can run court data against
 * the backend whatever `NEXT_PUBLIC_AUTH_SOURCE` is. The error mapping mirrors
 * `lib/auth/http.ts` for the one call it makes.
 */

import { api, isApiError, type ApiClient } from "@/lib/api";
import { AuthError } from "@/lib/auth";

import { allActions } from "../actions";
import type { CourtRolesRepository } from "./repository";
import type {
  CourtActionCode,
  CourtEstablishment,
  CourtIdentity,
  CourtRoleLabel,
  CourtroomAccess,
} from "../types";

/** An action entry from the backend: a bare code, or `{ action, scopes }` when scoped. */
type ActionEntry = string | { action?: unknown };

type CourtroomBody = {
  id?: unknown;
  name?: unknown;
  roles?: unknown;
  actions?: unknown;
};

type EstablishmentBody = {
  id?: unknown;
  name?: unknown;
  actions?: unknown;
  courtrooms?: unknown;
};

type MyCourtRolesBody = {
  establishments?: unknown;
};

/** `POST /sessions/` — only the field court sign-in reads. */
type SessionBody = {
  /** True for an employee account (spec 0042). */
  is_employee?: unknown;
};

const text = (value: unknown): string => (typeof value === "string" ? value : "");

/** `+91` plus the 10 national digits, the form the backend validator wants. */
function toBackendMobile(national: string): string {
  return `+91${national}`;
}

/** Action codes from the mixed entry list: a bare string, or the `action` of a scoped one. */
function toActionCodes(value: unknown): CourtActionCode[] {
  if (!Array.isArray(value)) return [];
  const codes: CourtActionCode[] = [];
  for (const entry of value as ActionEntry[]) {
    if (typeof entry === "string") codes.push(entry);
    else if (entry && typeof entry.action === "string") codes.push(entry.action);
  }
  return codes;
}

function toRoleLabels(value: unknown): CourtRoleLabel[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((role): CourtRoleLabel => ({
      code: text((role as CourtRoleLabel)?.code),
      name: text((role as CourtRoleLabel)?.name),
    }))
    .filter((role) => role.code);
}

function toCourtroom(body: CourtroomBody): CourtroomAccess {
  return {
    id: text(body.id),
    name: text(body.name),
    roles: toRoleLabels(body.roles),
    actions: toActionCodes(body.actions),
  };
}

function toEstablishment(body: EstablishmentBody): CourtEstablishment {
  return {
    id: text(body.id),
    name: text(body.name),
    actions: toActionCodes(body.actions),
    courtrooms: Array.isArray(body.courtrooms)
      ? (body.courtrooms as CourtroomBody[]).map(toCourtroom)
      : [],
  };
}

function toEstablishments(body: MyCourtRolesBody): CourtEstablishment[] {
  return Array.isArray(body.establishments)
    ? (body.establishments as EstablishmentBody[]).map(toEstablishment)
    : [];
}

export class HttpCourtRolesRepository implements CourtRolesRepository {
  constructor(private readonly client: ApiClient = api) {}

  async signIn(mobile: string, password: string): Promise<CourtIdentity> {
    let session: SessionBody;
    try {
      session = await this.client.post<SessionBody>("sessions", {
        mobile_number: toBackendMobile(mobile),
        password,
      });
    } catch (error) {
      if (isApiError(error) && error.kind === "http") {
        // A 403 that is a failed CSRF check is a deployment fault, not a credential one.
        if (error.status === 403 && error.message.startsWith("CSRF Failed")) {
          throw new AuthError("unavailable", { message: error.message, cause: error });
        }
        if (error.status === 400 || error.status === 401) {
          throw new AuthError("invalid-credentials", { cause: error });
        }
        if (error.status === 403) throw new AuthError("approval-pending", { cause: error });
      }
      throw new AuthError("unavailable", { cause: error });
    }

    // Only an employee account holds court access (spec 0042): a citizen's would sign in
    // to an empty court. Say so, and end the session it opened. A response without the
    // flag (a backend before spec 0042) carries on and is judged by its court access.
    if (session?.is_employee === false) {
      await this.client.delete("sessions").catch(() => undefined);
      throw new AuthError("not-employee");
    }

    // The session is live now. Court access decides the courtroom picker; the name is
    // cosmetic, so a failure to read it falls back to the number rather than failing.
    const [summary, name] = await Promise.all([
      this.client.get<MyCourtRolesBody>("court-roles/me"),
      this.displayName(mobile),
    ]);

    return { name, mobile, establishments: toEstablishments(summary) };
  }

  async currentActions(): Promise<CourtActionCode[]> {
    const summary = await this.client.get<MyCourtRolesBody>("court-roles/me");
    return [...allActions(toEstablishments(summary))];
  }

  private async displayName(mobile: string): Promise<string> {
    try {
      const me = await this.client.get<{ name?: unknown }>("users/me");
      const name = text(me?.name).trim();
      return name || mobile;
    } catch {
      // Court staff may carry no citizen profile; the rail's foot can show the number.
      return mobile;
    }
  }
}
