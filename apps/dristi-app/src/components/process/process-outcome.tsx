"use client";

import { ListChecksIcon } from "lucide-react";

import { OutcomeHeader } from "@/components/feedback";
import type { ProcessSay } from "@/components/process/use-act-copy";
import { cn } from "@/lib/utils";

/**
 * What an act did, as the product's outcome: the confirm or viewer it was taken from
 * turns into its result in place (feedback-states §3), the same takeover every other
 * signing and filing flow ends on. All through is success; some through is neutral with a
 * checklist, never the tick; none through is error, with no shake (the system failed,
 * not the person).
 */
export function ProcessOutcome({
  say,
  titleFrom,
  className,
}: {
  say: ProcessSay;
  titleFrom: "dialog" | "alert-dialog";
  className?: string;
}) {
  return (
    <OutcomeHeader
      titleFrom={titleFrom}
      focusTitle
      compact
      tone={say.tone === "partial" ? "neutral" : say.tone}
      icon={say.tone === "partial" ? ListChecksIcon : undefined}
      title={say.text}
      body={say.also}
      className={cn(className)}
    />
  );
}
