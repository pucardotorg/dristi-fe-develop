"use client";

import * as React from "react";
import { DndContext, PointerSensor, useDraggable, useSensor, useSensors } from "@dnd-kit/core";
import { ArrowDownIcon, ArrowUpIcon, GripVerticalIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { CONTROL_REVEAL } from "@/components/chrome/motion";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  movedTo,
  offsetWhileDragging,
  placeUnder,
  settledOffset,
  type RowBox,
} from "@/lib/cases/arrange-rows";
import { cn } from "@/lib/utils";

/** This list says its own moves aloud. */
const SILENT = {
  onDragStart: () => undefined,
  onDragMove: () => undefined,
  onDragOver: () => undefined,
  onDragEnd: () => undefined,
  onDragCancel: () => undefined,
};

type Drag = { from: number; to: number; by: number; rows: RowBox[] };

/**
 * Documents in the order they are to be numbered (evidence-marking `EVM-14`). A row is
 * dragged by its handle and the numbers follow as it moves. The same handle works without
 * a drag, as Home's cards do (WCAG 2.5.7): a press offers Move up and Move down, and the
 * up and down arrow keys move the row, which keeps the focus and is said aloud.
 *
 * Shared by Mark as evidence in the case file and by the order item it becomes.
 */
export function ArrangeDocuments({
  documents,
  labelledBy,
  disabled = false,
  onChange,
  removable = false,
}: {
  documents: readonly { id: string; name: string }[];
  labelledBy: string;
  disabled?: boolean;
  onChange: (ids: string[]) => void;
  removable?: boolean;
}) {
  const t = useTranslations();
  const contextId = React.useId();
  const listRef = React.useRef<HTMLOListElement>(null);
  const [said, setSaid] = React.useState("");
  const [drag, setDrag] = React.useState<Drag | null>(null);
  /* Where a dropped row was let go, for it to glide the last few pixels into its place. */
  const dropped = React.useRef<{ id: string; by: number } | null>(null);
  const refocus = React.useRef<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
  const ids = documents.map((document) => document.id);
  const order = ids.join();
  const movable = !disabled && documents.length > 1;
  const dragging = drag !== null;

  function move(from: number, to: number) {
    if (to < 0 || to >= ids.length || to === from) return;
    onChange(movedTo(ids, from, to));
    setSaid(
      t("arrangeDocuments_movedTo", {
        name: documents[from].name,
        position: String(to + 1),
        count: String(ids.length),
      }),
    );
  }

  React.useLayoutEffect(() => {
    const row = (id: string) =>
      [...(listRef.current?.children ?? [])].find(
        (node): node is HTMLElement => node instanceof HTMLElement && node.dataset.row === id,
      );
    if (dropped.current) {
      const { id, by } = dropped.current;
      dropped.current = null;
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        row(id)?.animate([{ transform: `translateY(${by}px)` }, { transform: "none" }], {
          duration: CONTROL_REVEAL.duration,
          easing: CONTROL_REVEAL.easing,
        });
      }
    }
    if (refocus.current) {
      row(refocus.current)?.querySelector<HTMLElement>("[data-handle]")?.focus();
      refocus.current = null;
    }
  }, [order, dragging]);

  /* Escape puts the row back, and only that: it must not also close the form or dialog. */
  React.useEffect(() => {
    if (!dragging) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setDrag(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [dragging]);

  return (
    <DndContext
      id={contextId}
      sensors={sensors}
      collisionDetection={() => []}
      accessibility={{ announcements: SILENT, screenReaderInstructions: { draggable: "" } }}
      onDragStart={({ active }) => {
        const from = ids.indexOf(String(active.id));
        const rows = [...(listRef.current?.children ?? [])].map((node) => {
          const { top, height } = node.getBoundingClientRect();
          return { top, height };
        });
        if (from >= 0) setDrag({ from, to: from, by: 0, rows });
      }}
      onDragMove={({ delta }) =>
        setDrag((now) => now && { ...now, ...placeUnder(now.rows, now.from, delta.y) })
      }
      onDragEnd={() => {
        if (!drag) return;
        dropped.current = {
          id: ids[drag.from],
          by: drag.by - settledOffset(drag.rows, drag.from, drag.to),
        };
        setDrag(null);
        move(drag.from, drag.to);
      }}
      onDragCancel={() => setDrag(null)}
    >
      <ol
        ref={listRef}
        aria-labelledby={labelledBy}
        className={cn(
          "flex min-w-0 flex-col divide-y divide-hairline rounded-xl border border-hairline bg-card",
          dragging && "cursor-grabbing select-none",
        )}
      >
        {documents.map((document, index) => (
          <Row
            key={document.id}
            document={document}
            /* The number it would take if let go now. */
            number={(drag ? movedTo(ids, drag.from, drag.to).indexOf(document.id) : index) + 1}
            offset={drag ? offsetWhileDragging(drag, index) : 0}
            lifted={drag?.from === index}
            dragging={dragging}
            movable={movable}
            first={index === 0}
            last={index === documents.length - 1}
            onStep={(by, byKey) => {
              if (byKey) refocus.current = document.id;
              move(index, index + by);
            }}
            onRemove={
              removable && !disabled
                ? () => onChange(ids.filter((id) => id !== document.id))
                : undefined
            }
          />
        ))}
      </ol>
      <span className="sr-only" aria-live="polite">
        {said}
      </span>
    </DndContext>
  );
}

function Row({
  document,
  number,
  offset,
  lifted,
  dragging,
  movable,
  first,
  last,
  onStep,
  onRemove,
}: {
  document: { id: string; name: string };
  number: number;
  offset: number;
  lifted: boolean;
  dragging: boolean;
  movable: boolean;
  first: boolean;
  last: boolean;
  onStep: (by: -1 | 1, byKey: boolean) => void;
  onRemove?: () => void;
}) {
  const t = useTranslations();
  const [open, setOpen] = React.useState(false);
  const { setNodeRef, setActivatorNodeRef, listeners } = useDraggable({
    id: document.id,
    disabled: !movable,
  });
  return (
    <li
      ref={setNodeRef}
      data-row={document.id}
      style={offset ? { transform: `translateY(${offset}px)` } : undefined}
      className={cn(
        "flex min-h-12 min-w-0 items-start gap-2 py-1 pr-1",
        movable ? "pl-1" : "pl-3",
        dragging && !lifted && "transition-transform duration-200 motion-reduce:transition-none",
        lifted && "relative z-10 rounded-xl bg-card shadow-raised ring-1 ring-hairline",
      )}
    >
      {movable ? (
        <DropdownMenu open={open} onOpenChange={setOpen}>
          <DropdownMenuTrigger asChild>
            <Button
              ref={setActivatorNodeRef}
              type="button"
              variant="ghost"
              size="icon"
              data-handle=""
              aria-label={t("arrangeDocuments_move", { name: document.name })}
              className="-mr-1 cursor-grab touch-none text-muted-foreground active:cursor-grabbing"
              /* The menu waits for the press to end: moving first is a drag. */
              onPointerDown={(event) => {
                listeners?.onPointerDown?.(event);
                event.preventDefault();
              }}
              onClick={() => setOpen(true)}
              onKeyDown={(event) => {
                if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
                event.preventDefault();
                onStep(event.key === "ArrowUp" ? -1 : 1, true);
              }}
            >
              <GripVerticalIcon aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-auto">
            <DropdownMenuItem disabled={first} onSelect={() => onStep(-1, false)}>
              <ArrowUpIcon aria-hidden />
              {t("arrangeDocuments_moveUp")}
            </DropdownMenuItem>
            <DropdownMenuItem disabled={last} onSelect={() => onStep(1, false)}>
              <ArrowDownIcon aria-hidden />
              {t("arrangeDocuments_moveDown")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
      <span className="w-5 shrink-0 py-2.5 text-body-compact text-muted-foreground tabular-nums">
        {number}.
      </span>
      <span className="min-w-0 flex-1 py-2.5 text-body-compact break-words">{document.name}</span>
      {onRemove ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="shrink-0 text-muted-foreground"
          aria-label={t("arrangeDocuments_remove", { name: document.name })}
          onClick={onRemove}
        >
          <XIcon aria-hidden />
        </Button>
      ) : null}
    </li>
  );
}
