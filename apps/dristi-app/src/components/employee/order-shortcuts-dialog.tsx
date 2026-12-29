"use client";

import { fitsCaseType } from "@/lib/templates/templates";
import type { CaseTypeCode } from "@/lib/cases/case-type";
import * as React from "react";

import type { RichTextSuggestion } from "@/components/cases/rich-text-field";
import { onOwnLayer } from "@/components/chrome/discard-guard";
import { TemplatesPanel } from "@/components/templates/templates-panel";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  matchOrderShortcuts,
  readOrderShortcuts,
  serverOrderShortcuts,
  shortcutInsertion,
  subscribeToOrderShortcuts,
  type OrderShortcut,
} from "@/lib/employee/order-shortcuts";
import type { Template, TemplatePlace } from "@/lib/templates/types";
import { useTranslations } from "next-intl";

export function useOrderShortcuts(): readonly OrderShortcut[] {
  return React.useSyncExternalStore(
    subscribeToOrderShortcuts,
    readOrderShortcuts,
    serverOrderShortcuts,
  );
}

/**
 * The editor's `/` completion over the shortcuts: names only — a sentence being typed is
 * never finished for the typist — and the shortcut's text in place of `/` and the query.
 */
export function useShortcutSuggestion(caseType: CaseTypeCode): RichTextSuggestion {
  const every = useOrderShortcuts();
  /* Only the texts that apply to the case's type (TMP-12). */
  const shortcuts = React.useMemo(
    () => every.filter((entry) => fitsCaseType(entry, caseType)),
    [every, caseType],
  );
  return React.useMemo(
    () => ({
      resolve: (query, mode) =>
        mode === "trigger"
          ? matchOrderShortcuts(shortcuts, query).map((entry) => ({
              key: entry.id,
              label: entry.name,
              ghost: entry.name,
              detail: entry.text,
            }))
          : [],
      accept: (key) => {
        const entry = shortcuts.find((shortcut) => shortcut.id === key);
        return entry ? shortcutInsertion(entry) : null;
      },
    }),
    [shortcuts],
  );
}

/**
 * The order screen's Templates window: the same templates list as Settings › Templates
 * (one component, two doors; SHC-05), plus Insert for an order template. Editing opens
 * the list's own side panel, which asks before discarding; the window itself is a view,
 * so a click outside closes it.
 */
export function OrderTemplatesDialog({
  open,
  onOpenChange,
  onInsert,
  initialPlace = "order",
  caseType,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Put this one in the text and go back to it. */
  onInsert: (template: Template) => void;
  /** The place it inserts into, and lists: Statements when opened from Record statements. */
  initialPlace?: TemplatePlace;
  /** The case's type as the running court files it (`useCaseType`). */
  caseType: CaseTypeCode;
}) {
  const t = useTranslations();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby={undefined}
        className="flex max-h-[90svh] flex-col gap-4 overflow-hidden sm:max-w-3xl md:max-w-5xl"
        onInteractOutside={(event) => {
          /* The editor and the delete question open over the window; working in them is
             not a click outside it. */
          if (onOwnLayer(event.target) || isOverlayOfList(event.target)) event.preventDefault();
        }}
      >
        <TemplatesPanel
          places={["order", "statement"]}
          insert={{ place: initialPlace, onInsert, caseType }}
          frame={(body, newButton) => (
            <>
              {/* The title and “New … template” share the header, as in Settings; the
                  close button keeps the corner. */}
              <DialogHeader className="flex-row items-center justify-between gap-3 pr-10">
                <DialogTitle>{t("orderShortcutsDialog_shortcuts")}</DialogTitle>
                {newButton}
              </DialogHeader>
              <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">{body}</div>
            </>
          )}
        />
      </DialogContent>
    </Dialog>
  );
}

/** A press inside the list's editor window or its delete question. */
function isOverlayOfList(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.closest(
      '[data-slot="dialog-content"], [data-slot="dialog-overlay"], [data-slot="alert-dialog-content"], [data-slot="alert-dialog-overlay"]',
    ) !== null
  );
}
