"use client";

import * as React from "react";

import { isNotIntegratedError } from "@/lib/data/source";
import type { RegisterCase } from "@/lib/employee/register-cases";

import { getRegistrationRepository } from "./data";

export type RegistrationQueueStatus = "loading" | "ready" | "error" | "not-connected";

export type RegistrationQueueResult = {
  rows: RegisterCase[];
  status: RegistrationQueueStatus;
  reload: () => void;
};

/**
 * The registration queue — complaints cleared by scrutiny — from `getRegistrationRepository()`.
 *
 * `rows` are kept in place across a refetch so the previous list stays visible until the
 * new one arrives rather than flashing empty. Only the first load reads as `loading`.
 */
export function useRegistrationQueue(): RegistrationQueueResult {
  const [rows, setRows] = React.useState<RegisterCase[]>([]);
  const [ready, setReady] = React.useState(false);
  const [failure, setFailure] = React.useState<"error" | "not-connected" | null>(null);
  const [reloadTick, setReloadTick] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await getRegistrationRepository().listQueue();
        if (cancelled) return;
        setRows(result);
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
  }, [reloadTick]);

  const reload = React.useCallback(() => setReloadTick((tick) => tick + 1), []);
  const status: RegistrationQueueStatus = !ready ? "loading" : (failure ?? "ready");
  return { rows, status, reload };
}
