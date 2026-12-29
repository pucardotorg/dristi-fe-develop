"use client";

import { fill, joinDialog } from "@/lib/join/content";
import type { StepCount } from "@/lib/join/steps";
import type { Locale } from "@/lib/onboarding/content";

/** "Step 2 of 7", beside a join window's title (design critique, Dec 24). */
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
    <span id={id} className="mr-8 shrink-0 text-body-compact text-muted-foreground tabular-nums">
      {fill(joinDialog.stepOf, locale, { step: String(count.step), total: String(count.total) })}
    </span>
  );
}
