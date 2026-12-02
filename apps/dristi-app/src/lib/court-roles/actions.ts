/**
 * Court actions, and the one seat the chrome derives from them.
 *
 * The backend grants *actions*, not role names (dristi-be spec 0029 §3.3). The UI gates
 * on an action being present, never on a role title (RLE-08). These are the codes
 * scrutiny and registration check (`apps/scrutiny/court_actions.py`).
 */

import type { CourtRole } from "@/lib/employee/content";

import type { CourtActionCode, CourtEstablishment } from "./types";

/** Scrutiny officer's actions — `SCRUTINY_STAGE` (spec 0024 §8). */
export const SCRUTINY_ACTIONS = [
  "scrutiny.flag",
  "scrutiny.send_back",
  "scrutiny.forward",
] as const;

/** Case registerer's actions (spec 0024 §6). */
export const REGISTRATION_ACTIONS = ["registration.register", "registration.send_back"] as const;

/** Every effective action code across an establishment and its courtrooms. */
export function effectiveActions(establishment: CourtEstablishment): Set<CourtActionCode> {
  const codes = new Set<CourtActionCode>(establishment.actions);
  for (const room of establishment.courtrooms) {
    for (const code of room.actions) codes.add(code);
  }
  return codes;
}

/** Every effective action the caller holds anywhere. */
export function allActions(establishments: CourtEstablishment[]): Set<CourtActionCode> {
  const codes = new Set<CourtActionCode>();
  for (const establishment of establishments) {
    for (const code of effectiveActions(establishment)) codes.add(code);
  }
  return codes;
}

/** True when the caller holds any of `wanted`. */
export function holdsAny(codes: Set<CourtActionCode>, wanted: readonly CourtActionCode[]): boolean {
  return wanted.some((code) => codes.has(code));
}

/**
 * Which seat the court chrome runs as, derived from the actions the backend grants.
 *
 * This is **not** a permission: the seat only decides which rows the rail offers and
 * which controls a screen shows (`court-role.ts`), and the backend enforces the real
 * checks regardless. It is derived from actions, never a role name (RLE-08): a caller
 * who may scrutinise gets the Scrutiny officer's seat; everyone else gets the bench, the
 * seat the court side has always defaulted to.
 */
export function deriveSeat(establishments: CourtEstablishment[]): CourtRole {
  const codes = allActions(establishments);
  if (holdsAny(codes, SCRUTINY_ACTIONS)) return "scrutiny-officer";
  return "magistrate";
}
