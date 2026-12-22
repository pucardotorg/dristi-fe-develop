"use client";

import * as React from "react";

import { useCourt } from "@/components/court/court-provider";
import { showsCaseType } from "@/lib/cases/case-type";
import {
  adoptCaseTypeColumn,
  ALL_TOGGLEABLE,
  canonicalOrder,
  canonicalToggleable,
  DEFAULT_COLUMN_ORDER,
  DEFAULT_TOGGLEABLE_VISIBLE,
  isDefaultColumnOrder,
  isDefaultToggleableVisible,
  migrateStoredColumnOrder,
  moveVisibleColumn,
  shiftVisibleColumn,
  type DropSide,
  type TableColumnId,
  type ToggleableTableColumnId,
} from "@/lib/cases/table-columns";

/** New key so the visibility-only list is not read as order + visibility. */
const STORAGE_KEY = "dristi.cases.tableColumns.v2";

type StoredColumns = {
  visible: readonly ToggleableTableColumnId[];
  order: readonly TableColumnId[];
};

const DEFAULT_STORED: StoredColumns = {
  visible: DEFAULT_TOGGLEABLE_VISIBLE,
  order: DEFAULT_COLUMN_ORDER,
};

const DEFAULT_SNAPSHOT = serialize(DEFAULT_STORED);

const listeners = new Set<() => void>();

function serialize(value: StoredColumns): string {
  return JSON.stringify({
    visible: value.visible,
    order: value.order,
  });
}

function parse(raw: string): StoredColumns {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return DEFAULT_STORED;
    const record = parsed as { visible?: unknown; order?: unknown };
    if (!Array.isArray(record.visible) || !Array.isArray(record.order)) {
      return DEFAULT_STORED;
    }
    const savedOrder = record.order.filter((entry): entry is string => typeof entry === "string");
    return adoptCaseTypeColumn(savedOrder, {
      visible: canonicalToggleable(
        record.visible.filter((entry): entry is string => typeof entry === "string"),
      ),
      order: migrateStoredColumnOrder(canonicalOrder(savedOrder)),
    });
  } catch {
    return DEFAULT_STORED;
  }
}

function read(): string {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === null) return DEFAULT_SNAPSHOT;
    return serialize(parse(stored));
  } catch {
    return DEFAULT_SNAPSHOT;
  }
}

function subscribe(onStoreChange: () => void) {
  listeners.add(onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    listeners.delete(onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function write(next: StoredColumns) {
  try {
    window.localStorage.setItem(STORAGE_KEY, serialize(next));
  } catch {
    /* private mode / blocked storage */
  }
  listeners.forEach((listener) => listener());
}

function current(): StoredColumns {
  return parse(read());
}

/** Whether a column is on screen: ticked, and one this court's list has. */
function shows(stored: StoredColumns, id: TableColumnId, typed: boolean): boolean {
  if (id === "caseNumber") return true;
  if (id === "caseType" && !typed) return false;
  return stored.visible.includes(id);
}

/**
 * Column visibility and order are a personal working style, not a shareable
 * filter — persist locally, keep them out of the URL.
 */
export function useCasesTableColumns(): {
  order: readonly TableColumnId[];
  /** Whether this court's list has the column at all, shown or hidden. */
  isOffered: (id: TableColumnId) => boolean;
  isVisible: (id: TableColumnId) => boolean;
  toggle: (id: ToggleableTableColumnId) => void;
  reorder: (
    from: TableColumnId,
    to: TableColumnId,
    options?: { hideStage?: boolean; side?: DropSide },
  ) => void;
  shift: (id: TableColumnId, delta: -1 | 1, options?: { hideStage?: boolean }) => void;
  /** Every column on, order untouched. */
  showAll: () => void;
  reset: () => void;
  isDefault: boolean;
  isAllVisible: boolean;
} {
  const typed = showsCaseType(useCourt().profile.caseTypes);
  const snapshot = React.useSyncExternalStore(subscribe, read, () => DEFAULT_SNAPSHOT);
  const stored = React.useMemo(() => parse(snapshot), [snapshot]);

  const isOffered = React.useCallback((id: TableColumnId) => typed || id !== "caseType", [typed]);

  const isVisible = React.useCallback(
    (id: TableColumnId) => shows(stored, id, typed),
    [stored, typed],
  );

  const toggle = React.useCallback((id: ToggleableTableColumnId) => {
    const now = current();
    const nextVisible = now.visible.includes(id)
      ? now.visible.filter((entry) => entry !== id)
      : canonicalToggleable([...now.visible, id]);
    write({ ...now, visible: nextVisible });
  }, []);

  const reorder = React.useCallback(
    (
      from: TableColumnId,
      to: TableColumnId,
      options?: { hideStage?: boolean; side?: DropSide },
    ) => {
      const now = current();
      const visible = (id: TableColumnId) => shows(now, id, typed);
      write({
        ...now,
        order: moveVisibleColumn(now.order, from, to, visible, options?.hideStage, options?.side),
      });
    },
    [typed],
  );

  const shift = React.useCallback(
    (id: TableColumnId, delta: -1 | 1, options?: { hideStage?: boolean }) => {
      const now = current();
      const visible = (columnId: TableColumnId) => shows(now, columnId, typed);
      write({
        ...now,
        order: shiftVisibleColumn(now.order, id, delta, visible, options?.hideStage),
      });
    },
    [typed],
  );

  const showAll = React.useCallback(() => {
    const now = current();
    write({ ...now, visible: ALL_TOGGLEABLE });
  }, []);

  const reset = React.useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    listeners.forEach((listener) => listener());
  }, []);

  return {
    order: stored.order,
    isOffered,
    isVisible,
    toggle,
    reorder,
    shift,
    showAll,
    reset,
    isDefault:
      isDefaultToggleableVisible(stored.visible) &&
      isDefaultColumnOrder(canonicalOrder(stored.order)),
    isAllVisible: stored.visible.length === ALL_TOGGLEABLE.length,
  };
}
