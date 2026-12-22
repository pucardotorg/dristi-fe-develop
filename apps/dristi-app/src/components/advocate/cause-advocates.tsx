"use client";

import { useHoverPopover } from "@/components/cases/case-advocates";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { advHome, fillCopy } from "@/lib/advocate/content";
import type { Locale } from "@/lib/onboarding/content";
import { pick } from "@/lib/onboarding/content";
import { cn } from "@/lib/utils";

/** Up to this many names are written out; beyond it only the first is. */
const NAMES_IN_FULL = 2;

/**
 * A cause-list matter's advocates: one or two in full, three or more as the first name
 * and "+N more" (owner, Dec 22), so a matter with ten advocates takes no more room than
 * one with two. "+N more" lists everyone, on hover with a mouse and on a tap or Enter
 * everywhere.
 */
export function CauseAdvocates({
  names,
  locale,
  stacked = false,
}: {
  names: readonly string[];
  locale: Locale;
  /** The table's narrow column: "+N more" takes the second line. */
  stacked?: boolean;
}) {
  const { open, openedByHover, onOpenChange, hoverProps } = useHoverPopover();
  if (names.length <= NAMES_IN_FULL) {
    const all = names.join(", ");
    return (
      <span className={stacked ? "line-clamp-2" : "block wrap-anywhere md:truncate"} title={all}>
        {all}
      </span>
    );
  }
  const heading = pick(advHome.colAdvocates, locale);
  const more = fillCopy(advHome.courtFilterMore, locale, { n: String(names.length - 1) });
  return (
    <span className={cn("flex min-w-0", stacked ? "flex-col items-start" : "gap-1.5")}>
      <span className="max-w-full truncate" title={names[0]}>
        {names[0]}
      </span>
      <Popover open={open} onOpenChange={onOpenChange}>
        <PopoverTrigger asChild {...hoverProps}>
          {/* Above a live card's own tap layer; the inset carries the 40px target. */}
          <button
            type="button"
            aria-label={`${heading}: ${names[0]}, ${more}`}
            className="relative z-10 shrink-0 cursor-pointer rounded-sm text-foreground underline decoration-dotted underline-offset-4 outline-none after:absolute after:-inset-x-1.5 after:-inset-y-2.5 hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {more}
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          collisionPadding={16}
          className="w-64 text-body-compact"
          {...hoverProps}
          onOpenAutoFocus={(event) => {
            // A pointer passing over should not pull focus out of the list.
            if (openedByHover.current) event.preventDefault();
          }}
        >
          <PopoverHeader>
            <PopoverTitle className="text-body-compact font-medium">{heading}</PopoverTitle>
          </PopoverHeader>
          <ul className="flex flex-col gap-1">
            {names.map((name, index) => (
              <li key={`${name}-${index}`}>{name}</li>
            ))}
          </ul>
        </PopoverContent>
      </Popover>
    </span>
  );
}
