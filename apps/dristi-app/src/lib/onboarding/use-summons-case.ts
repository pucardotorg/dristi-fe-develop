"use client";

import * as React from "react";

import { isNotIntegratedError } from "@/lib/data/source";

import type { CaseSummary } from "./content";
import { getOnboardingRepository } from "./data";

/** Where the summons case stands: still loading, shown, or not to be had. */
export type SummonsCaseState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; summary: CaseSummary | undefined }
  /** The backend does not answer this yet: a known state, not a failure. */
  | { status: "not-connected" }
  /** The load failed: the walkthrough runs on its fallbacks, as for a missing case. */
  | { status: "error" };

/**
 * The case a summons link points to, for the walkthrough. No token, nothing to load.
 * Other tabs need not see it: it is read once per visit and never changed here.
 */
export function useSummonsCase(token: string | undefined): SummonsCaseState {
  // The answer, kept with the token it answers, so a new token reads as loading during
  // render instead of being reset inside the effect.
  const [settled, setSettled] = React.useState<{
    token: string;
    state: SummonsCaseState;
  } | null>(null);

  React.useEffect(() => {
    if (!token) return;
    let live = true;
    getOnboardingRepository()
      .getSummonsCase(token)
      .then(
        (summary) => {
          if (live) setSettled({ token, state: { status: "ready", summary } });
        },
        (error: unknown) => {
          if (!live) return;
          if (isNotIntegratedError(error)) {
            console.warn(error.message);
            setSettled({ token, state: { status: "not-connected" } });
            return;
          }
          setSettled({ token, state: { status: "error" } });
        },
      );
    return () => {
      live = false;
    };
  }, [token]);

  if (!token) return { status: "idle" };
  if (settled?.token !== token) return { status: "loading" };
  return settled.state;
}
