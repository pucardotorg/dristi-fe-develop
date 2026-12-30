"use client";

import type { ReactNode } from "react";

import type { CaseTypeCode } from "@/lib/cases/case-type";
import { cn } from "@/lib/utils";

import { useCaseTypeLabel } from "./use-case-type-label";

/**
 * "S-25, PSS Act | GJ-AHM-000455-2026": the case type before the case number, bold in
 * the number's grey (owner, Dec 22). On the case page, the Hearings list, and the cards
 * of the Cases list, Take action, Hearings and the cause list. Spans throughout, as some
 * of those cards are one button.
 * Where the court names no type, the number alone, exactly as given.
 *
 * Where the two do not fit, the number drops under the type and its divider goes: each
 * line starts 16px to the left of the edge, and the clip hides the divider standing
 * there. The clip sits 4px out, so a focus ring on the number still shows. Nothing here
 * is positioned: on a card the number's hit area stretches to the card itself.
 *
 * `trailing` is what reads on after the number, as in "· Arguments". It wraps as text
 * does, and never pushes the number off the type's line.
 */
export function CaseTypeLine({
  record,
  label,
  children,
  trailing,
  className,
  typeClassName,
}: {
  record: { caseType?: CaseTypeCode };
  /** The type's words where the row carries them ready, as the scrutiny queue's does. */
  label?: string;
  children: ReactNode;
  /** Text after the number, behind a dot, in a court that names a type or none. */
  trailing?: ReactNode;
  className?: string;
  /** The type's size, matching the number beside it. */
  typeClassName: string;
}) {
  const named = useCaseTypeLabel(record);
  const caseType = label || named;
  const number = trailing ? <>{children} ·</> : children;
  const after = trailing ? <> {trailing}</> : null;
  if (!caseType)
    return (
      <>
        {number}
        {after}
      </>
    );
  const line = (
    <span
      className={cn(
        "-ml-1 min-w-0 overflow-x-clip pl-1",
        trailing ? "inline-block max-w-full align-bottom" : "block",
        className,
      )}
    >
      <span className="-ml-4 flex flex-wrap items-center gap-y-1">
        <span
          className={cn(
            "pl-4 font-semibold whitespace-nowrap text-muted-foreground",
            typeClassName,
          )}
        >
          {caseType}
        </span>
        <span className="flex min-w-0 items-center pl-2">
          <span aria-hidden className="-mr-px h-4 w-px shrink-0 bg-border" />
          <span className="min-w-0 pl-2">{number}</span>
        </span>
      </span>
    </span>
  );
  return after ? (
    <>
      {line}
      {after}
    </>
  ) : (
    line
  );
}
