import { useMemo } from "react";

import { readSessionValue, useSessionValue, writeSessionValue } from "./demo-session";

/**
 * The case tasks paid or filed on this visit. The case panel and the case page draw
 * the same tasks, so both read this: one done in either leaves both. Kept for the
 * visit only, as every demo action is (`demo-session.ts`).
 */
const KEY = "settled-case-tasks";

function parse(value: string | null): Set<string> {
  return new Set(value ? value.split(",") : []);
}

export function settleCaseTask(id: string): void {
  const settled = parse(readSessionValue(KEY));
  settled.add(id);
  writeSessionValue(KEY, [...settled].join(","));
}

export function useSettledCaseTasks(): ReadonlySet<string> {
  const value = useSessionValue(KEY);
  return useMemo(() => parse(value), [value]);
}
