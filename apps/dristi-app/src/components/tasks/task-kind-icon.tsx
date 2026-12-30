import {
  CalendarClock,
  FileClock,
  FileUp,
  IndianRupee,
  MailQuestion,
  PenLine,
  Undo2,
  type LucideIcon,
} from "lucide-react";

import type { TaskKind } from "@/lib/tasks/types";
import { cn } from "@/lib/utils";

/**
 * What the task asks for, at a glance: one icon per kind, all muted. The one
 * table every task list reads (the Hearings side panel, a case's Take action
 * card), so a kind looks the same wherever the task shows. The kind comes with
 * the task; nothing here reads its words.
 */
export const TASK_KIND_ICON: Record<TaskKind, LucideIcon> = {
  sign: PenLine,
  pay: IndianRupee,
  file: FileUp,
  returned: Undo2,
  review: MailQuestion,
  hearing: CalendarClock,
  draft: FileClock,
};

/** The kind's icon in its small sunken well, as the Hearings side panel draws it. */
export function TaskKindIcon({ kind, className }: { kind: TaskKind; className?: string }) {
  const Icon = TASK_KIND_ICON[kind];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-muted-foreground",
        className,
      )}
    >
      <Icon className="size-4" />
    </span>
  );
}
