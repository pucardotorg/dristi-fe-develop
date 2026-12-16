"use client";

import * as React from "react";

import { getCasesRepository } from "@/lib/cases/data";
import type { CaseRecord } from "@/lib/cases/types";
import { isNotIntegratedError } from "@/lib/data/source";

import { getRepository } from "./data";
import { homeVisitDay, lastHomeDashboard, rememberHomeDashboard } from "./home-visit";
import type { HearingsToday, HomeDay } from "./types";

/**
 * Everything the advocate's Home reads, through the repositories: the day (tasks and
 * hearings per working day), today's courts, the cases joined rather than filed, and the
 * office's cases (for Recent cases' bookmarks and filing dates). Reads from cases too, so
 * "not connected yet" from either feature shows as itself.
 *
 * One screen reads it, so this is a hook rather than a store. Other tabs needn't see this
 * tab's state: the Home only reads, and acting on a task holds for this visit only.
 *
 * Coming back to Home in the same tab on the same day starts from the Home last loaded
 * (`home-visit.ts`) while a fresh copy loads quietly behind it, so the cards don't flash
 * through the loading placeholder on every return.
 */
export type HomeDashboard = {
  day: HomeDay;
  hearings: HearingsToday;
  joined: Record<string, string>;
  cases: CaseRecord[];
};

export type HomeDashboardLoad =
  | { state: "loading" }
  | { state: "ready"; data: HomeDashboard }
  | { state: "not-connected" }
  | { state: "failed"; error: unknown };

export function useHomeDashboard(): { load: HomeDashboardLoad; reload: () => void } {
  const [load, setLoad] = React.useState<HomeDashboardLoad>(() => {
    const last = lastHomeDashboard(homeVisitDay());
    return last ? { state: "ready", data: last } : { state: "loading" };
  });
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    let live = true;
    Promise.resolve()
      .then(() => {
        const repo = getRepository();
        return Promise.all([
          repo.getHomeDay(),
          repo.getHearingsToday(),
          repo.listJoinedCases(),
          getCasesRepository().listOfficeCases(),
        ]);
      })
      .then(([day, hearings, joined, cases]) => {
        if (!live) return;
        const data = { day, hearings, joined, cases };
        rememberHomeDashboard(homeVisitDay(), data);
        setLoad({ state: "ready", data });
      })
      .catch((error: unknown) => {
        if (!live) return;
        setLoad(
          isNotIntegratedError(error) ? { state: "not-connected" } : { state: "failed", error },
        );
      });
    return () => {
      live = false;
    };
  }, [attempt]);

  const reload = React.useCallback(() => {
    setLoad({ state: "loading" });
    setAttempt((n) => n + 1);
  }, []);

  return { load, reload };
}
