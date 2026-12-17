"use client";

import * as React from "react";

import { isNotIntegratedError } from "@/lib/data/source";

import { getScrutinyRepository } from "./data";
import { recordScrutinyFiling } from "./queue";
import type { ScrutinyCase } from "./types";

export type ScrutinyCaseStatus = "loading" | "ready" | "not-found" | "error" | "not-connected";

export type ScrutinyCaseResult = {
  /** The assembled case, or `null` until it loads, when not found, or on a failure. */
  caseData: ScrutinyCase | null;
  status: ScrutinyCaseStatus;
  /** Re-run the fetch — the error state's "Try again". */
  reload: () => void;
};

/**
 * One filing's review workbench for a route id, from `getScrutinyRepository()`.
 *
 * `not-found` (the repository answered `null`) is told apart from `error` (the fetch
 * failed) and `not-connected` (`isNotIntegratedError` — the backend has no such method
 * yet), so the screen shows each as itself. Only the first load reads as `loading`.
 */
export function useScrutinyCase(caseId: string): ScrutinyCaseResult {
  const [caseData, setCaseData] = React.useState<ScrutinyCase | null>(null);
  const [ready, setReady] = React.useState(false);
  const [failure, setFailure] = React.useState<"not-found" | "error" | "not-connected" | null>(
    null,
  );
  const [reloadTick, setReloadTick] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await getScrutinyRepository().getCaseDetail(caseId);
        if (cancelled) return;
        setCaseData(result);
        if (result?.filing.caseId && result.filing.no) {
          recordScrutinyFiling(result.filing.caseId, result.filing.no);
        }
        setFailure(result === null ? "not-found" : null);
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
  }, [caseId, reloadTick]);

  const reload = React.useCallback(() => setReloadTick((tick) => tick + 1), []);
  const status: ScrutinyCaseStatus = !ready ? "loading" : (failure ?? "ready");
  return { caseData, status, reload };
}
