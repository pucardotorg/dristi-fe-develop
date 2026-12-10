"use client";

import * as React from "react";

import { isNotIntegratedError } from "@/lib/data/source";
import type {
  DecidedRegistration,
  RegistrationOutcome,
  RegistrationRequest,
} from "@/lib/employee/approve-registrations";

import { getRepository } from "./data";

export type ApproveRegistrationsStatus = "loading" | "ready" | "error" | "not-connected";

export type UseApproveRegistrationsResult = {
  /** Current pending queue from the backend (excludes in-session decisions). */
  queue: RegistrationRequest[];
  pendingStatus: ApproveRegistrationsStatus;
  reload: () => void;
  approve: (id: string) => Promise<void>;
  reject: (id: string, reason: string) => Promise<void>;
  /** Load decided registrations for the given outcome; returns the list. */
  fetchDecided: (outcome: RegistrationOutcome) => Promise<DecidedRegistration[]>;
};

/**
 * Loads the pending registration queue and exposes approve / reject operations.
 *
 * The queue is fetched on mount (and on `reload()`). It keeps the previous list
 * visible across a refetch so the table never flashes empty. Only the first load
 * reads as `"loading"`.
 *
 * `approve` and `reject` call the backend; the screen handles optimistic UI
 * (moving the row to the decided list locally) after each succeeds.
 *
 * `fetchDecided` is called lazily when the Approved / Rejected tab is opened.
 */
export function useApproveRegistrations(): UseApproveRegistrationsResult {
  const [queue, setQueue] = React.useState<RegistrationRequest[]>([]);
  const [ready, setReady] = React.useState(false);
  const [failure, setFailure] = React.useState<"error" | "not-connected" | null>(null);
  const [reloadTick, setReloadTick] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await getRepository().listPendingRegistrations();
        if (cancelled) return;
        setQueue(result);
        setFailure(null);
      } catch (error) {
        if (cancelled) return;
        setFailure(isNotIntegratedError(error) ? "not-connected" : "error");
      }
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const reload = React.useCallback(() => setReloadTick((tick) => tick + 1), []);

  const approve = React.useCallback(async (id: string) => {
    await getRepository().approveRegistration(id);
  }, []);

  const reject = React.useCallback(async (id: string, reason: string) => {
    await getRepository().rejectRegistration(id, reason);
  }, []);

  const fetchDecided = React.useCallback(
    (outcome: RegistrationOutcome) => getRepository().listDecidedRegistrations(outcome),
    [],
  );

  const pendingStatus: ApproveRegistrationsStatus = !ready ? "loading" : (failure ?? "ready");
  return { queue, pendingStatus, reload, approve, reject, fetchDecided };
}
