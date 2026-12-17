import type { CourtRole } from "./content";

/** Where the court's day starts — and so where signing in lands. */
const AFTER_SIGN_IN = "/employee/hearings";

/** A seat whose rail is one row lands on that row, not on a screen it is not offered. */
const AFTER_SIGN_IN_FOR: Partial<Record<CourtRole, string>> = {
  "post-officer": "/employee/sign-process",
};

/**
 * With hearings switched off (`FF_COURT_HEARINGS`), Today's hearings is not there to land
 * on: the scrutiny officer lands on their queue, everyone else on All cases.
 */
const WITHOUT_HEARINGS = "/employee/cases";
const WITHOUT_HEARINGS_FOR: Partial<Record<CourtRole, string>> = {
  "scrutiny-officer": "/employee/scrutiny",
};

/** The screen a seat lands on after signing in. */
export function landingAfterSignIn(role: CourtRole, hearingsShown: boolean): string {
  if (!hearingsShown) return WITHOUT_HEARINGS_FOR[role] ?? WITHOUT_HEARINGS;
  return AFTER_SIGN_IN_FOR[role] ?? AFTER_SIGN_IN;
}
