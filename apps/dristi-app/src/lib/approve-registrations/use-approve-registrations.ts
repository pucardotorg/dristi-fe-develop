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
 * Module-level version counter. Bumped after every approve or reject so that
 * `useApproveRegistrationsCount` (mounted in the sidebar) re-fetches immediately
 * without needing a prop or context to carry the signal across the component tree.
 */
let _decisionVersion = 0;
const _decisionListeners = new Set<() => void>();

function notifyDecision() {
  _decisionVersion++;
  _decisionListeners.forEach((fn) => fn());
}

function useDecisionVersion() {
  const [v, setV] = React.useState(_decisionVersion);
  React.useEffect(() => {
    const fn = () => setV(_decisionVersion);
    _decisionListeners.add(fn);
    return () => {
      _decisionListeners.delete(fn);
    };
  }, []);
  return v;
}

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
    notifyDecision();
  }, []);

  const reject = React.useCallback(async (id: string, reason: string) => {
    await getRepository().rejectRegistration(id, reason);
    notifyDecision();
  }, []);

  const fetchDecided = React.useCallback(
    (outcome: RegistrationOutcome) => getRepository().listDecidedRegistrations(outcome),
    [],
  );

  const pendingStatus: ApproveRegistrationsStatus = !ready ? "loading" : (failure ?? "ready");
  return { queue, pendingStatus, reload, approve, reject, fetchDecided };
}

/**
 * The live pending count for the rail's Approve registrations badge — the length of
 * `listPendingRegistrations()`. `null` until loaded, or on failure, so the rail keeps
 * its own fallback rather than flashing to zero. `enabled` is false for seats without
 * the row, so they fetch nothing. Mirrors `useScrutinyRegistryCount`.
 *
 * Re-fetches whenever `approve` or `reject` succeeds (via the module-level version
 * counter) so the badge updates immediately without a page reload.
 */
export function useApproveRegistrationsCount(enabled: boolean): number | null {
  const [count, setCount] = React.useState<number | null>(null);
  const decisionVersion = useDecisionVersion();

  React.useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    (async () => {
      try {
        const result = await getRepository().listPendingRegistrations();
        if (!cancelled) setCount(result.length);
      } catch {
        // Leave null; rail keeps its own fallback rather than showing zero.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled, decisionVersion]);

  return count;
}
