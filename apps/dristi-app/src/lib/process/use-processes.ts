"use client";

import * as React from "react";

import { isNotIntegratedError } from "@/lib/data/source";

import { getRepository } from "./data";
import type { CourtProcess, ProcessReturn, ProcessReturnReasons, ProcessSendResult } from "./types";

/**
 * The court's process line, through the repository.
 *
 * One screen reads it, so this is a hook rather than a store. Another tab does not see
 * this tab's acts until it reloads: the sandbox reseeds on every page load anyway, and
 * against the backend the next load reads the server's line.
 */
export type ProcessLoad =
  | { state: "loading" }
  | { state: "ready" }
  | { state: "not-connected" }
  | { state: "failed"; error: unknown };

/**
 * Fired on the window after any act changes the line, so other readers in this tab (the
 * rail's count) read it again. Another tab does not hear it; it reads on its next load.
 */
export const PROCESSES_CHANGED = "dristi:processes-changed";

/** The return form's reasons, loaded apart so the line never waits on them. */
export type ReturnReasonsLoad =
  | { state: "loading" }
  | { state: "ready"; lists: ProcessReturnReasons }
  | { state: "not-connected" }
  | { state: "failed" };

/** Each act rejects when the repository does; the screen says so and keeps the selection. */
export type ProcessActs = {
  receiveEnvelopes(ids: string[]): Promise<void>;
  sign(ids: string[]): Promise<void>;
  markSent(ids: string[]): Promise<void>;
  publish(ids: string[]): Promise<void>;
  send(ids: string[]): Promise<ProcessSendResult>;
  recordReturns(entries: ProcessReturn[]): Promise<void>;
};

export function useProcesses(): {
  rows: CourtProcess[];
  load: ProcessLoad;
  reload: () => void;
  reasons: ReturnReasonsLoad;
  acts: ProcessActs;
} {
  const [rows, setRows] = React.useState<CourtProcess[]>([]);
  const [load, setLoad] = React.useState<ProcessLoad>({ state: "loading" });
  const [attempt, setAttempt] = React.useState(0);
  const [reasons, setReasons] = React.useState<ReturnReasonsLoad>({ state: "loading" });

  React.useEffect(() => {
    let live = true;
    Promise.resolve()
      .then(() => getRepository().listProcesses())
      .then((list) => {
        if (!live) return;
        setRows(list);
        setLoad({ state: "ready" });
      })
      .catch((error: unknown) => {
        if (!live) return;
        setLoad(
          isNotIntegratedError(error) ? { state: "not-connected" } : { state: "failed", error },
        );
      });
    return () => {
      live = false;
    };
  }, [attempt]);

  React.useEffect(() => {
    let live = true;
    Promise.resolve()
      .then(() => getRepository().listReturnReasons())
      .then((lists) => {
        if (live) setReasons({ state: "ready", lists });
      })
      .catch((error: unknown) => {
        if (live)
          setReasons(
            isNotIntegratedError(error) ? { state: "not-connected" } : { state: "failed" },
          );
      });
    return () => {
      live = false;
    };
  }, [attempt]);

  const reload = React.useCallback(() => {
    setLoad({ state: "loading" });
    setAttempt((count) => count + 1);
  }, []);

  /** Put the stored rows back into the line, in place, and tell the rail. */
  const merge = React.useCallback((stored: CourtProcess[]) => {
    const byId = new Map(stored.map((process) => [process.id, process]));
    setRows((current) => current.map((process) => byId.get(process.id) ?? process));
    window.dispatchEvent(new Event(PROCESSES_CHANGED));
  }, []);

  const acts = React.useMemo<ProcessActs>(
    () => ({
      receiveEnvelopes: async (ids) => merge(await getRepository().receiveEnvelopes(ids)),
      sign: async (ids) => merge(await getRepository().signProcesses(ids)),
      markSent: async (ids) => merge(await getRepository().markSent(ids)),
      publish: async (ids) => merge(await getRepository().publishProcesses(ids)),
      recordReturns: async (entries) => merge(await getRepository().recordReturns(entries)),
      send: async (ids) => {
        const repository = getRepository();
        const result = await repository.sendProcesses(ids);
        merge(await repository.listProcesses());
        return result;
      },
    }),
    [merge],
  );

  return { rows, load, reload, reasons, acts };
}
