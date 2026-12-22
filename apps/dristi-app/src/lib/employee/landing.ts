import type { CourtId } from "@/lib/court/profiles";
import type { Flags } from "@/lib/flags/resolve";

import type { CourtRole } from "./content";
import {
  COURT_NAV_LINKS,
  courtNavGroupsFor,
  courtNavGroupsForActions,
  courtNavGroupsForCourt,
  courtNavGroupsForFlags,
  courtNavGroupsForSeat,
  courtNavItemsForFlags,
  courtNavItemsForSeat,
  courtHasNavRow,
  navRowGrantedByActions,
  navRowShownByFlags,
  type CourtNavItem,
} from "./navigation";

/** Who is signing in, where, and what this deployment has switched on. */
export type LandingContext = {
  role: CourtRole;
  court: CourtId;
  /** The account's backend actions; none known leaves the seat rules to decide, as the rail does. */
  actions: readonly string[];
  flags: Flags;
};

/**
 * Where each seat would rather start, in order. The court's day starts at Today's hearings;
 * with hearings off the scrutiny officer starts at their queue and the bench at All cases;
 * the post officer's only work is Sign process.
 */
const PREFERRED: readonly string[] = ["todays-hearings", "all-cases"];
const PREFERRED_FOR: Partial<Record<CourtRole, readonly string[]>> = {
  "post-officer": ["sign-process"],
  "scrutiny-officer": ["todays-hearings", "scrutiny"],
};

/**
 * The rows this person's rail offers, in rail order: the same filters the rail applies
 * (`CourtNav`) — the deployment's court, the seat, the backend actions and the flags.
 */
export function courtRowsOffered({ role, court, actions, flags }: LandingContext): CourtNavItem[] {
  const links = courtNavItemsForFlags(courtNavItemsForSeat(COURT_NAV_LINKS, role, court), flags);
  const groups = courtNavGroupsForFlags(
    courtNavGroupsForActions(
      courtNavGroupsForSeat(
        courtNavGroupsForCourt(courtNavGroupsFor("tabs"), court),
        role,
        court,
        actions,
      ),
      actions,
    ),
    flags,
  );
  return [...links, ...groups.flatMap((group) => group.items)];
}

/**
 * The queues the account's backend actions grant outright, where this state has them and
 * the deployment has them on. The seat a sign-in derives (`deriveSeat`) is the scrutiny
 * officer or the magistrate, and a state that gives scrutiny to another seat (the Ahlmad,
 * in Punjab & Haryana) leaves that seat's rail without its queue; the actions still say
 * what the person does.
 */
function rowsGrantedByActions({ court, actions, flags }: LandingContext): CourtNavItem[] {
  return courtNavGroupsFor("tabs")
    .flatMap((group) => group.items)
    .filter(
      (row) =>
        navRowGrantedByActions(row.id, actions) &&
        courtHasNavRow(court, row.id) &&
        navRowShownByFlags(row.id, flags),
    );
}

/**
 * The screen a seat lands on after signing in: its preferred row when its rail offers it,
 * else the first row its rail offers, else a queue its backend actions grant. So nobody
 * lands on a screen their court, account or deployment does not have. `null` when there
 * is none at all.
 */
export function landingAfterSignIn(context: LandingContext): string | null {
  const offered = courtRowsOffered(context);
  const candidates = [
    ...offered,
    ...rowsGrantedByActions(context).filter((row) => !offered.some((o) => o.id === row.id)),
  ].filter((row) => row.href);
  for (const id of PREFERRED_FOR[context.role] ?? PREFERRED) {
    const row = candidates.find((candidate) => candidate.id === id);
    if (row?.href) return row.href;
  }
  return candidates[0]?.href ?? null;
}
