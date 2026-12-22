"use client";

import { advocatesOf } from "@/lib/tasks/permissions";
import type { Case, Person } from "@/lib/tasks/types";
import { cn } from "@/lib/utils";
import { AvatarGroup, AvatarGroupCount } from "@/components/ui/avatar";
import { useHoverPopover } from "@/components/cases/case-advocates";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { PersonAvatar } from "@/components/tasks/person-avatar";
import { useTranslations } from "next-intl";

/**
 * A stack of advocates: the viewer first when among them, then the main advocate
 * (first on the vakalatnama) and the rest; at most `max` faces and a "+n". The list of
 * names opens on hover with a mouse and on a tap or Enter everywhere (owner, Dec 22). The DS
 * `AvatarGroup` supplies the rings; faces are the 32px default under a 4px overlap so
 * two initials stay legible (the 24px size under 8px clips them).
 *
 * By default the stack is the case's advocates, which is what a case row or a hearing
 * card means by it. Pass `advocates` to show a narrower set the caller has worked out —
 * the tasks table's "Who can act" column passes the people who hold that task's acting
 * verb, so the column's heading and its faces answer the same question (2026-09-15).
 */
export function AdvocateStack({
  kase,
  people,
  user,
  advocates,
  label = "Advocates",
  max = 3,
  className,
}: {
  kase: Case;
  people: Person[];
  user: Person;
  /** Override the set shown. Defaults to every advocate on the case. */
  advocates?: Person[];
  /** How the group names itself to a screen reader. */
  label?: string;
  max?: number;
  className?: string;
}) {
  const t = useTranslations();
  const { open, openedByHover, onOpenChange, hoverProps } = useHoverPopover();
  const onCase = advocates ?? advocatesOf(kase, people);
  const all = [
    ...onCase.filter((p) => p.id === user.id),
    ...onCase.filter((p) => p.id !== user.id),
  ];
  const shown = all.slice(0, max);
  const rest = all.length - shown.length;
  const onVakalatnama = (p: Person) => kase.signatories.includes(p.id);
  const names = all
    .map((p) => (onVakalatnama(p) ? `${p.name} (on the vakalatnama)` : p.name))
    .join(", ");
  if (!all.length) return null;
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <div className={cn("relative w-fit", className)}>
        <AvatarGroup aria-hidden="true" className="w-fit -space-x-1">
          {shown.map((p) => (
            <PersonAvatar key={p.id} person={p} you={p.id === user.id} size="default" />
          ))}
          {rest > 0 ? (
            <AvatarGroupCount className="bg-surface-sunken text-caption font-medium tabular-nums text-foreground">
              +{rest}
            </AvatarGroupCount>
          ) : null}
        </AvatarGroup>
        {/* The whole stack is one button laid over the faces; the inset makes it 40px tall. */}
        <PopoverTrigger asChild {...hoverProps}>
          <button
            type="button"
            aria-label={`${label}: ${names}`}
            className="absolute inset-0 z-10 cursor-pointer rounded-full outline-none after:absolute after:-inset-y-1 after:inset-x-0 focus-visible:ring-3 focus-visible:ring-ring/50"
            onClick={(event) => event.stopPropagation()}
          />
        </PopoverTrigger>
      </div>
      <PopoverContent
        align="start"
        collisionPadding={16}
        className="w-64 text-body-compact"
        {...hoverProps}
        // React passes a click in the list on to the row, which would open the task.
        onClick={(event) => event.stopPropagation()}
        onOpenAutoFocus={(event) => {
          // A pointer passing over should not pull focus out of the list.
          if (openedByHover.current) event.preventDefault();
        }}
      >
        <PopoverHeader>
          <PopoverTitle className="text-body-compact font-medium">{label}</PopoverTitle>
        </PopoverHeader>
        <ul className="flex flex-col gap-1">
          {all.map((p) => (
            <li key={p.id}>
              {p.name}
              {onVakalatnama(p) ? (
                <span className="text-muted-foreground">
                  {" "}
                  {t("advocateStack_onTheVakalatnama")}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
