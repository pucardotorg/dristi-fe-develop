"use client";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

/**
 * "1 other" / "6 others" inside a line of names: a tap or click opens who they are.
 * A popover, not a hover card, so it works the same on a touch screen.
 */
export function OthersPopover({
  label,
  heading,
  names,
}: {
  /** The visible words, "6 others". */
  label: string;
  /** Heading inside the popover and the trigger's accessible name, "Other accused". */
  heading: string;
  names: readonly string[];
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          // The 40px tap target is an invisible layer around the words, so it does not
          // stretch the line it sits in and push that line away from the one above.
          className="relative inline rounded-sm underline decoration-dotted underline-offset-4 after:absolute after:inset-x-0 after:top-1/2 after:h-10 after:-translate-y-1/2 after:content-[''] hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          aria-label={`${heading}: ${label}`}
        >
          {label}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" collisionPadding={16} className="w-64">
        <p className="text-caption font-semibold text-muted-foreground">{heading}</p>
        <ul className="mt-2 flex max-h-64 flex-col gap-1 overflow-y-auto text-body-compact">
          {names.map((name, index) => (
            <li key={`${name}-${index}`}>{name}</li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
