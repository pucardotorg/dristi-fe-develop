"use client";

import * as React from "react";

import { isNotIntegratedError } from "@/lib/data/source";

import type { VakLoad } from "./create-store";
import { getRepository } from "./data";
import type { FiledCase } from "./registries";

const NO_CASES: readonly FiledCase[] = [];

/**
 * The filed cases a vakalatnama can be for. Read when the scope step opens and never
 * changed here, so other tabs need not see it.
 */
export function useFiledCases(): {
  load: VakLoad;
  cases: readonly FiledCase[];
  reload: () => void;
} {
  const [attempt, setAttempt] = React.useState(0);
  // The answer, kept with the attempt it answers, so trying again reads as loading at once.
  const [settled, setSettled] = React.useState<{
    attempt: number;
    load: VakLoad;
    cases: readonly FiledCase[];
  } | null>(null);

  React.useEffect(() => {
    let live = true;
    getRepository()
      .listFiledCases()
      .then(
        (cases) => {
          if (live) setSettled({ attempt, load: "ready", cases });
        },
        (error: unknown) => {
          if (!live) return;
          const load = isNotIntegratedError(error) ? "not-connected" : "load-failed";
          setSettled({ attempt, load, cases: NO_CASES });
        },
      );
    return () => {
      live = false;
    };
  }, [attempt]);

  const reload = React.useCallback(() => setAttempt((n) => n + 1), []);
  if (settled?.attempt !== attempt) return { load: "loading", cases: NO_CASES, reload };
  return { load: settled.load, cases: settled.cases, reload };
}
