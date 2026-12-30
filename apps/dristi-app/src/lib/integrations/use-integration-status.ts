"use client";

import * as React from "react";

import { isNotIntegratedError } from "@/lib/data/source";

import { getRepository } from "./data";
import type { IntegrationStatus } from "./status";

export type IntegrationStatusLoad = "loading" | "ready" | "load-failed" | "not-connected";

export type IntegrationStatusState = {
  load: IntegrationStatusLoad;
  list: readonly IntegrationStatus[];
  reload: () => void;
  /** Ask again while keeping the list on screen; resolves false when the check failed. */
  refresh: () => Promise<boolean>;
  /** A refresh is on its way. */
  refreshing: boolean;
};

type Loaded = { load: IntegrationStatusLoad; list: readonly IntegrationStatus[] };

const LOADING: Loaded = { load: "loading", list: [] };

/**
 * Whether each outside service is working, read when the section opens and again when the
 * person asks (stakeholder review A10, 9 Dec 2026). Other tabs need not follow it live: it
 * is read again each time Settings shows it.
 */
export function useIntegrationStatus(): IntegrationStatusState {
  const [loaded, setLoaded] = React.useState<Loaded>(LOADING);
  const [attempt, setAttempt] = React.useState(0);
  const [refreshing, setRefreshing] = React.useState(false);

  React.useEffect(() => {
    let current = true;
    getRepository()
      .listStatus()
      .then(
        (list) => {
          if (current) setLoaded({ load: "ready", list });
        },
        (error: unknown) => {
          if (!current) return;
          const notConnected = isNotIntegratedError(error);
          if (notConnected) console.warn(error.message);
          setLoaded({ load: notConnected ? "not-connected" : "load-failed", list: [] });
        },
      );
    return () => {
      current = false;
    };
  }, [attempt]);

  return {
    ...loaded,
    reload: () => {
      setLoaded(LOADING);
      setAttempt((count) => count + 1);
    },
    refreshing,
    refresh: async () => {
      setRefreshing(true);
      try {
        const list = await getRepository().listStatus();
        setLoaded({ load: "ready", list });
        return true;
      } catch {
        return false;
      } finally {
        setRefreshing(false);
      }
    },
  };
}
