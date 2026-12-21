"use client";

import * as React from "react";

import { isNotIntegratedError } from "@/lib/data/source";

import { recordRegisterCase } from "@/lib/employee/register-cases";
import { getRegistrationRepository } from "./data";
import type { RegistrationDetail } from "./types";

export type RegistrationCaseStatus = "loading" | "ready" | "not-found" | "error" | "not-connected";

export type RegistrationCaseResult = {
  detail: RegistrationDetail | null;
  status: RegistrationCaseStatus;
  reload: () => void;
};

/**
 * One complaint's detail for the registration screen, from `getRegistrationRepository()`.
 *
 * `not-found` (the repository answered `null`) is told apart from `error` (the fetch failed)
 * and `not-connected` (`isNotIntegratedError`) so the screen can show each as itself.
 */
export function useRegistrationCase(caseId: string): RegistrationCaseResult {
  const [detail, setDetail] = React.useState<RegistrationDetail | null>(null);
  const [ready, setReady] = React.useState(false);
  const [failure, setFailure] = React.useState<"not-found" | "error" | "not-connected" | null>(
    null,
  );
  const [reloadTick, setReloadTick] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await getRegistrationRepository().getCaseDetail(caseId);
        if (cancelled) return;
        setDetail(result);
        if (result?.caseId && result.filingNumber) {
          recordRegisterCase(result.caseId, result.filingNumber);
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
  const status: RegistrationCaseStatus = !ready ? "loading" : (failure ?? "ready");
  return { detail, status, reload };
}
