import type { CourtRole } from "./content";

/** Where the court's day starts — and so where signing in lands. */
const AFTER_SIGN_IN = "/employee/hearings";

/** A seat whose rail is one row lands on that row, not on a screen it is not offered. */
const AFTER_SIGN_IN_FOR: Partial<Record<CourtRole, string>> = {
  "post-officer": "/employee/sign-process",
};

/**
 * With hearings switched off (`FF_COURT_HEARINGS`), Today's hearings is not there to land
 * on: the scrutiny officer lands on their queue, everyone else on All cases, or, with
 * that switched off too (`FF_COURT_ALL_CASES`), on Register cases.
 */
const WITHOUT_HEARINGS = "/employee/cases";
const WITHOUT_HEARINGS_OR_CASES = "/employee/register-cases";
const WITHOUT_HEARINGS_FOR: Partial<Record<CourtRole, string>> = {
  "scrutiny-officer": "/employee/scrutiny",
};

/** Which of the court's landing screens are switched on. */
export type LandingFlags = { hearings: boolean; allCases: boolean };

/** The screen a seat lands on after signing in. */
export function landingAfterSignIn(role: CourtRole, shown: LandingFlags): string {
  if (!shown.hearings) {
    return (
      WITHOUT_HEARINGS_FOR[role] ?? (shown.allCases ? WITHOUT_HEARINGS : WITHOUT_HEARINGS_OR_CASES)
    );
  }
  return AFTER_SIGN_IN_FOR[role] ?? AFTER_SIGN_IN;
}
