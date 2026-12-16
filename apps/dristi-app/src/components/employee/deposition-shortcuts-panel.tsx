"use client";

import * as React from "react";

import type { RichTextSuggestion } from "@/components/cases/rich-text-field";
import {
  matchDepositionShortcuts,
  readDepositionShortcuts,
  serverDepositionShortcuts,
  subscribeToDepositionShortcuts,
  type DepositionShortcut,
} from "@/lib/employee/deposition-shortcuts";

export function useDepositionShortcuts(): readonly DepositionShortcut[] {
  return React.useSyncExternalStore(
    subscribeToDepositionShortcuts,
    readDepositionShortcuts,
    serverDepositionShortcuts,
  );
}

/**
 * The field's `/` completion over the shortcuts, as on the order screen: names only, and
 * the shortcut's text in place of `/` and the query, as paragraphs of its own.
 */
export function useDepositionSuggestion(kind: "deposition" | "examination"): RichTextSuggestion {
  const shortcuts = useDepositionShortcuts();
  return React.useMemo(
    () => ({
      resolve: (query, mode) =>
        mode === "trigger"
          ? matchDepositionShortcuts(shortcuts, query, kind).map((entry) => ({
              key: entry.id,
              label: entry.name,
              ghost: entry.name,
              detail: entry.text,
            }))
          : [],
      accept: (key) => {
        const entry = shortcuts.find((shortcut) => shortcut.id === key);
        return entry ? { kind: "block", html: entry.html } : null;
      },
    }),
    [shortcuts, kind],
  );
}
