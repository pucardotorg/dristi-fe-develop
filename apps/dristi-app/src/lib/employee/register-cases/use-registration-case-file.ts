"use client";

import * as React from "react";

import { isNotIntegratedError } from "@/lib/data/source";

import { getRegistrationRepository } from "./data";
import type { RegistrationCaseFile } from "./types";

export type RegistrationCaseFileStatus =
  "loading" | "ready" | "not-found" | "error" | "not-connected";

export type RegistrationCaseFileResult = {
  caseFile: RegistrationCaseFile | null;
  status: RegistrationCaseFileStatus;
  reload: () => void;
};

/**
 * The case file for a registration-queue complaint, from `getRegistrationRepository()`.
 *
 * `not-found` (the repository answered `null`) is told apart from `error` and
 * `not-connected` (`isNotIntegratedError`) so the tab can show each as itself.
 */
export function useRegistrationCaseFile(caseId: string): RegistrationCaseFileResult {
  const [caseFile, setCaseFile] = React.useState<RegistrationCaseFile | null>(null);
  const [ready, setReady] = React.useState(false);
  const [failure, setFailure] = React.useState<"not-found" | "error" | "not-connected" | null>(
    null,
  );
  const [reloadTick, setReloadTick] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await getRegistrationRepository().getCaseFile(caseId);
        if (cancelled) return;
        setCaseFile(result);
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
  const status: RegistrationCaseFileStatus = !ready ? "loading" : (failure ?? "ready");
  return { caseFile, status, reload };
}
