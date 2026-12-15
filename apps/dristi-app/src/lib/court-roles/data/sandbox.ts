/**
 * Court sign-in without a backend — for `npm run dev:sandbox` and design review. Design
 * owns this file. Nothing leaves the browser and nothing persists.
 *
 * It answers the way the backend does, so the sign-in screen and courtroom picker are
 * exercised exactly as in production: an unknown number fails with the same vague
 * `invalid-credentials`, any password is accepted (there is no directory to check one
 * against), and `GET /court-roles/me/` is mirrored by the demo establishment below.
 *
 * The demo numbers match the backend's seeded accounts (`dristi-be/seed_scrutiny_demo.py`),
 * so the same number signs in whichever mode the app runs in:
 *   9811100002 — Scrutiny officer (establishment-wide, with courtrooms to pick from).
 *   9811100003 — Case registerer (establishment-wide, no courtroom to pick).
 *   9811100004 — both duties.
 */

import { AuthError } from "@/lib/auth";
import { readCourtSession } from "@/lib/employee/session";

import { REGISTRATION_ACTIONS, SCRUTINY_ACTIONS } from "../actions";
import type { CourtActionCode, CourtEstablishment, CourtIdentity } from "../types";
import type { CourtRolesRepository } from "./repository";

const ESTABLISHMENT_NAME = "NI Act Court, Ernakulam";

/** Two courtrooms, so the picker's multi-room path has something to show in the sandbox. */
const DEMO_COURTROOMS = [
  { id: "demo-cr-1", name: `Courtroom 1, ${ESTABLISHMENT_NAME}`, roles: [], actions: [] },
  { id: "demo-cr-2", name: `Courtroom 2, ${ESTABLISHMENT_NAME}`, roles: [], actions: [] },
];

type DemoAccount = {
  name: string;
  actions: string[];
  /** Whether this account is assigned courtrooms (pick path) or establishment-wide. */
  withCourtrooms: boolean;
};

const DEMO_ACCOUNTS: Record<string, DemoAccount> = {
  "9811100002": {
    name: "Demo Scrutiny Officer",
    actions: [...SCRUTINY_ACTIONS, "requests.approve_registration"],
    withCourtrooms: true,
  },
  "9811100003": {
    name: "Demo Case Registerer",
    actions: [...REGISTRATION_ACTIONS],
    withCourtrooms: false,
  },
  "9811100004": {
    name: "Demo Officer and Registerer",
    actions: [...SCRUTINY_ACTIONS, ...REGISTRATION_ACTIONS],
    withCourtrooms: false,
  },
};

function establishmentFor(account: DemoAccount): CourtEstablishment {
  return {
    id: "demo-ern-ni-court",
    name: ESTABLISHMENT_NAME,
    actions: account.actions,
    courtrooms: account.withCourtrooms ? DEMO_COURTROOMS : [],
  };
}

export class SandboxCourtRolesRepository implements CourtRolesRepository {
  async signIn(mobile: string, password: string): Promise<CourtIdentity> {
    const account = DEMO_ACCOUNTS[mobile];
    // Any non-empty password, like the citizen sandbox: there is nothing to check one
    // against. An unknown number fails the way the backend fails a wrong one.
    if (!account || !password) throw new AuthError("invalid-credentials");
    return { name: account.name, mobile, establishments: [establishmentFor(account)] };
  }

  async currentActions(): Promise<CourtActionCode[]> {
    // No backend cookie to read: the sandbox's current user is whoever the court session
    // holds (its mobile keys the demo accounts, as `enter()` stores it). Empty when
    // nobody has signed in through the court sign-in.
    const account = DEMO_ACCOUNTS[readCourtSession().username];
    return account ? [...account.actions] : [];
  }
}
