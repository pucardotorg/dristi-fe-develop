"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import {
  clearCourtSession,
  readCourtSession,
  serverCourtSession,
  subscribeToCourtSession,
} from "@/lib/employee/session";

import { getCourtRolesRepository } from "./data";
import { isSessionGone } from "./session-expiry";
import type { CourtActionCode } from "./types";

const NONE: CourtActionCode[] = [];

/**
 * The signed-in court user's backend action codes, for the rail to gate its
 * action-governed rows on (RLE-08) — `getCourtRolesRepository().currentActions()`.
 *
 * Not kept in the court session (a frozen demo store): it is live backend data, so it is
 * read through the repository instead, cookie-based against the backend and from the
 * current demo user in the sandbox. Empty until it loads, on any failure, and whenever
 * nobody is signed in — the state the rail treats as "actions unknown", leaving the seat
 * rules to decide the rows on their own.
 *
 * When the backend says the session cookie is gone while the browser still holds a court
 * session, the stored session is cleared and the person is sent to the court sign-in:
 * the browser copy outlives the cookie, and showing someone as signed in over calls that
 * all fail is worse than asking them to sign in again.
 *
 * Re-read when the signed-in user changes (sign-in, sign-out, a seat the switcher picks
 * does not change the user, so it does not refetch), since the court rail outlives a
 * route change and would not otherwise.
 */
export function useCourtActions(): CourtActionCode[] {
  return useCourtActionsState().actions;
}

export type CourtActionsState = {
  actions: CourtActionCode[];
  /**
   * The read for the current user has finished, answered or not. Until then the rail's
   * action-gated rows stand on the seat rules alone, so nothing that asks the backend for
   * one of their queues should go out yet: an account without the action is refused.
   */
  settled: boolean;
};

/** `useCourtActions`, and whether its read for the current user has finished. */
export function useCourtActionsState(): CourtActionsState {
  const username = React.useSyncExternalStore(
    subscribeToCourtSession,
    () => readCourtSession().username,
    () => serverCourtSession().username,
  );
  const router = useRouter();
  // Whose read this is, so a change of user reads as unsettled until its own answer lands.
  const [read, setRead] = React.useState<{ for: string; actions: CourtActionCode[] } | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const codes = await getCourtRolesRepository().currentActions();
        if (!cancelled) setRead({ for: username, actions: codes });
      } catch (error) {
        if (!cancelled && username && isSessionGone(error)) {
          clearCourtSession();
          router.replace("/employee/login");
          return;
        }
        // No backend sign-in, or the read failed: leave the actions unknown so the seat
        // rules stand, rather than hiding rows on a guess.
        if (!cancelled) setRead({ for: username, actions: NONE });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [username, router]);

  const settled = read?.for === username;
  return { actions: settled ? read.actions : NONE, settled };
}
