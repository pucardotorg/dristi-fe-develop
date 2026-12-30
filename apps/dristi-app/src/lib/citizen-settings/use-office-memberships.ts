"use client";

import * as React from "react";

import { isNotIntegratedError } from "@/lib/data/source";

import { getRepository } from "./data";
import type { OfficeMembership } from "./types";

export type OfficeMembershipsLoad = "loading" | "ready" | "load-failed" | "not-connected";

export type OfficeMembershipsState = {
  load: OfficeMembershipsLoad;
  list: readonly OfficeMembership[];
  reload: () => void;
};

type Loaded = { load: OfficeMembershipsLoad; list: readonly OfficeMembership[] };

const LOADING: Loaded = { load: "loading", list: [] };

/**
 * The offices the signed-in person works in, read once when Settings shows them. Other
 * tabs need not follow it live: only the advocate changes it, on their People page.
 */
export function useOfficeMemberships(): OfficeMembershipsState {
  const [loaded, setLoaded] = React.useState<Loaded>(LOADING);
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    let current = true;
    getRepository()
      .listOffices()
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
  };
}
