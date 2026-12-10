/**
 * What an advocate account carries across the profile switch when it joins a case as
 * a litigant or PoA holder, so it can switch back without starting over (field
 * feedback row 164, owner 2026-11-27).
 *
 * Held in memory for the visit only: a client-side navigation keeps it, a refresh
 * clears it, as every demo action does. Not data (nothing the backend keeps), so it
 * never touches browser storage. Engineering: the real switch may need the case and
 * the verified code from the backend instead (see the PR's open questions).
 */

export type JoinHandoffKind = "self" | "poa";

export type JoinHandoff = {
  /** The role chosen in the advocate pop-up. */
  kind: JoinHandoffKind;
  /** How the advocate pop-up was opened: from a summons link, or by lookup. */
  mode: "summons" | "manual";
  /** The access code the advocate already verified. */
  code: string;
  /** The page the advocate started on (path and query), to return to. */
  from: string;
};

/** Why the litigant pop-up handed back: Back (reopen the advocate pop-up) or Leave. */
export type JoinReturnReason = "back" | "leave";

export type JoinReturn = JoinHandoff & { reason: JoinReturnReason };

let handoff: JoinHandoff | null = null;
let pendingReturn: JoinReturn | null = null;

/** The advocate pop-up hands the case to the litigant profile. */
export function startJoinHandoff(next: JoinHandoff): void {
  handoff = next;
  pendingReturn = null;
}

/** What the litigant pop-up is carrying, if the visit still holds it. */
export function currentJoinHandoff(): JoinHandoff | null {
  return handoff;
}

/**
 * The litigant pop-up hands back. Returns the page to land on: where the advocate
 * started, or the advocate home when the visit no longer holds it (after a refresh).
 */
export function returnFromJoinHandoff(reason: JoinReturnReason): string {
  const from = handoff?.from ?? "/advocate";
  pendingReturn = handoff ? { ...handoff, reason } : null;
  handoff = null;
  return from;
}

/** The return waiting for the page it lands on; read it without clearing it. */
export function pendingJoinReturn(): JoinReturn | null {
  return pendingReturn;
}

/** The landing page has picked the return up. */
export function clearJoinReturn(): void {
  pendingReturn = null;
}

/** The page the person is on now (path and query), to come back to. Browser only. */
export function currentPage(): string {
  if (typeof window === "undefined") return "/advocate";
  return `${window.location.pathname}${window.location.search}`;
}
