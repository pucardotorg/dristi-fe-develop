"use client";

import * as React from "react";

import { isNotIntegratedError } from "@/lib/data/source";

import { getScrutinyRepository } from "./data";
import type { Ball, Filing, QueueOwner } from "./types";

export type ScrutinyQueueStatus = "loading" | "ready" | "error" | "not-connected";

export type ScrutinyQueueResult = {
  /** The current tab's filings, after claimed and search. */
  rows: Filing[];
  /** Per-tab badge counts, kept across a refetch so the badges do not flash to zero. */
  counts: Record<Ball, number>;
  status: ScrutinyQueueStatus;
  /** Re-run the current query — the error state's "Try again". */
  reload: () => void;
};

const EMPTY_COUNTS: Record<Ball, number> = { registry: 0, advocate: 0, closed: 0 };

/**
 * The scrutiny queue for the chosen tab, claim and search, from `getScrutinyRepository()`.
 *
 * The backend does the tab/claimed/search filtering (spec 0024 §7.1); the screen keeps
 * the stage/case-type column filters, the sort and the pagination over `rows`. A
 * "not connected yet" rejection is told apart from a real failure so the screen can show
 * it as itself, without a "Try again" (`isNotIntegratedError`).
 *
 * `rows` and `counts` are left in place across a refetch, so changing tab or search shows
 * the previous page until the new one arrives rather than flashing empty — the same
 * bargain `useDrafts` makes. Only the first load reads as `loading`.
 */
export function useScrutinyQueue(
  tab: Ball,
  claimed: QueueOwner,
  search: string,
): ScrutinyQueueResult {
  const [rows, setRows] = React.useState<Filing[]>([]);
  const [counts, setCounts] = React.useState<Record<Ball, number>>(EMPTY_COUNTS);
  const [ready, setReady] = React.useState(false);
  const [failure, setFailure] = React.useState<"error" | "not-connected" | null>(null);
  const [reloadTick, setReloadTick] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const page = await getScrutinyRepository().listQueue({ tab, claimed, search });
        if (cancelled) return;
        setRows(page.rows);
        setCounts(page.counts);
        setFailure(null);
      } catch (error) {
        if (cancelled) return;
        setFailure(isNotIntegratedError(error) ? "not-connected" : "error");
      }
      if (cancelled) return;
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [tab, claimed, search, reloadTick]);

  const reload = React.useCallback(() => setReloadTick((tick) => tick + 1), []);
  const status: ScrutinyQueueStatus = !ready ? "loading" : (failure ?? "ready");
  return { rows, counts, status, reload };
}

/**
 * The live registry count for the rail's Scrutinise badge — `counts.registry` from one
 * queue read. `null` until it loads, or if the read fails, so the rail falls back to its
 * own number. `enabled` is false for seats without the Scrutinise row, so they fetch
 * nothing.
 */
export function useScrutinyRegistryCount(enabled: boolean): number | null {
  const [count, setCount] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    (async () => {
      try {
        const page = await getScrutinyRepository().listQueue({
          tab: "registry",
          claimed: "anyone",
          search: "",
        });
        if (!cancelled) setCount(page.counts.registry);
      } catch {
        // Leave it null; the rail keeps its own fallback count rather than showing zero.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return count;
}
