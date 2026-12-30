"use client";

import { fill, joinDialog } from "@/lib/join/content";
import type { StepCount } from "@/lib/join/steps";
import type { Locale } from "@/lib/onboarding/content";

/**
 * "Step 2 of 7", at the right end of the first line under a join window's title, below
 * the close button (design critique, Dec 24; owner, Dec 30). Place it just before the
 * description, in one block with it: it floats, so a longer description runs beside it
 * on the first line and takes the full width after that.
 */
export function JoinStepCount({
  id,
  count,
  locale,
}: {
  /** The title points here with `aria-describedby`, so moving to a step reads both. */
  id: string;
  count: StepCount | null;
  locale: Locale;
}) {
  if (!count) return null;
  return (
    <span id={id} className="float-right ml-4 text-body-compact text-muted-foreground tabular-nums">
      {fill(joinDialog.stepOf, locale, { step: String(count.step), total: String(count.total) })}
    </span>
  );
}
