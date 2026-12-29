"use client";

import { fitsCaseType } from "@/lib/templates/templates";
import type { CaseTypeCode } from "@/lib/cases/case-type";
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
export function useDepositionSuggestion(
  kind: "deposition" | "examination",
  caseType: CaseTypeCode,
): RichTextSuggestion {
  const every = useDepositionShortcuts();
  /* Only the questions that apply to the case's type (TMP-12). */
  const shortcuts = React.useMemo(
    () => every.filter((entry) => fitsCaseType(entry, caseType)),
    [every, caseType],
  );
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
