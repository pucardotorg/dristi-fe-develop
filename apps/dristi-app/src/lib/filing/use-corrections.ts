"use client";

import * as React from "react";

import { isNotIntegratedError } from "@/lib/data/source";

import { getCaseFilingRepository } from "./data";
import type { CaseRead } from "./data/cases-api";
import type { Corrections } from "./data/repository";

export type CorrectionsStatus = "loading" | "ready" | "not-found" | "error" | "not-connected";

export type CorrectionsResult = {
  /** The latest send-back's flagged items, or `null` until loaded / when not found. */
  corrections: Corrections | null;
  /** The case as filed, for the inline editors; `null` when it could not be read. */
  caseRead: CaseRead | null;
  status: CorrectionsStatus;
  reload: () => void;
};

/**
 * One case's scrutiny corrections and the case itself, from `getCaseFilingRepository()`.
 *
 * The corrections drive the screen's state (`not-found` / `error` / `not-connected` told
 * apart); the case is read alongside so each flagged field can show its filed value and an
 * inline editor. A case read that fails leaves `caseRead` null — the editors stay off and
 * the item falls back to keep-as-filed — without failing the screen.
 */
export function useCorrections(caseId: string): CorrectionsResult {
  const [corrections, setCorrections] = React.useState<Corrections | null>(null);
  const [caseRead, setCaseRead] = React.useState<CaseRead | null>(null);
  const [ready, setReady] = React.useState(false);
  const [failure, setFailure] = React.useState<"not-found" | "error" | "not-connected" | null>(
    null,
  );
  const [reloadTick, setReloadTick] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      const repo = getCaseFilingRepository();
      // The case is best-effort: its failure only turns the inline editors off.
      const [corr, kase] = await Promise.allSettled([
        repo.getCorrections(caseId),
        repo.getCase(caseId),
      ]);
      if (cancelled) return;
      setCaseRead(kase.status === "fulfilled" ? kase.value : null);
      if (corr.status === "fulfilled") {
        setCorrections(corr.value);
        setFailure(corr.value === null ? "not-found" : null);
      } else {
        setFailure(isNotIntegratedError(corr.reason) ? "not-connected" : "error");
      }
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [caseId, reloadTick]);

  const reload = React.useCallback(() => {
    setReady(false);
    setReloadTick((tick) => tick + 1);
  }, []);

  const status: CorrectionsStatus = !ready ? "loading" : (failure ?? "ready");
  return { corrections, caseRead, status, reload };
}
