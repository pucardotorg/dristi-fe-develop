import { dayOf, type DayKey } from "./prepared-ahead";
import type { HomeDashboard } from "./use-home-dashboard";

/**
 * What this tab remembers about Home between visits, held in memory only (owner, 2026-12-16:
 * the cards replaying their entrance every time you came back from another page was jarring).
 *
 * - The moments: Home's entrance (the hearing rings popping, the week's bars growing) and the
 *   floating Quick actions' one-time opening. Each plays once a day, then waits: coming back to
 *   Home from another page shows everything already in place.
 * - The last Home loaded, so coming back shows it at once while a fresh copy loads, instead of
 *   the loading placeholder flashing before the cards.
 *
 * A refresh, a new tab or signing out (`forgetHomeVisit`, wired into the shell's Sign out)
 * forgets it all, so the moments play again and nothing of one person's Home outlives their
 * session. Written only from effects and loads, which never run on the server (a module there
 * is shared by every request).
 */
export type HomeMoment = "entrance" | "quickIntro";

type Visit = {
  played: Partial<Record<HomeMoment, DayKey>>;
  last: { day: DayKey; data: HomeDashboard } | null;
};

let visit: Visit = { played: {}, last: null };

/** Today, as the court counts days: what "once a day" is measured in. */
export function homeVisitDay(now: Date = new Date()): DayKey {
  return dayOf(now.toISOString());
}

/** Whether this moment still has to play today (`day` from `homeVisitDay`). */
export function homeMomentDue(moment: HomeMoment, day: DayKey): boolean {
  return visit.played[moment] !== day;
}

/** The moment has played today; until tomorrow, a refresh or a sign-out it stays still. */
export function markHomeMoment(moment: HomeMoment, day: DayKey): void {
  visit.played = { ...visit.played, [moment]: day };
}

/** The Home last loaded in this tab today, or null (none yet, or it was another day's). */
export function lastHomeDashboard(day: DayKey): HomeDashboard | null {
  return visit.last?.day === day ? visit.last.data : null;
}

export function rememberHomeDashboard(day: DayKey, data: HomeDashboard): void {
  visit.last = { day, data };
}

/** Signing out: the next person (or the same one signing back in) starts fresh. */
export function forgetHomeVisit(): void {
  visit = { played: {}, last: null };
}
