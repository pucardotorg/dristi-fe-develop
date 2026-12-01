"use client";

import * as React from "react";

import type { CourtRole } from "@/lib/employee/content";
import type { CourtId } from "@/lib/court/profiles";

import { getRepository } from "./data";
import { processSeatFor, processWorkCount } from "./process";
import type { CourtProcess } from "./types";
import { PROCESSES_CHANGED } from "./use-processes";

/**
 * The rail's count for Process management: this seat's work in the line, read through the
 * repository and read again whenever the screen acts (`PROCESSES_CHANGED`), so the number
 * drops as work is done. Undefined until the line loads, and while the line is not
 * connected to the backend, so the rail shows no number rather than a wrong one.
 */
export function useProcessWorkCount(role: CourtRole, court: CourtId): number | undefined {
  const [rows, setRows] = React.useState<CourtProcess[] | null>(null);

  React.useEffect(() => {
    let live = true;
    const load = () => {
      Promise.resolve()
        .then(() => getRepository().listProcesses())
        .then((list) => {
          if (live) setRows(list);
        })
        .catch(() => {
          if (live) setRows(null);
        });
    };
    load();
    window.addEventListener(PROCESSES_CHANGED, load);
    return () => {
      live = false;
      window.removeEventListener(PROCESSES_CHANGED, load);
    };
  }, []);

  return rows === null ? undefined : processWorkCount(rows, processSeatFor(role, court));
}
