"use client";

import type { ReactNode } from "react";

import type { CaseTypeCode } from "@/lib/cases/case-type";
import { cn } from "@/lib/utils";

import { useCaseTypeLabel } from "./use-case-type-label";

/**
 * "S-25, PSS Act | GJ-AHM-000455-2026" inside a running line or a Case row: the pop-ups'
 * form of `CaseTypeLine`, which is a block of its own. The type keeps the weight of the
 * line it sits in, and the pair stays together when the line wraps. Where the court names
 * no type, the number alone, exactly as given.
 */
export function CaseTypeInline({
  record,
  children,
  typeClassName,
}: {
  record: { caseType?: CaseTypeCode };
  children: ReactNode;
  /** The type's weight, where it should differ from the line's. */
  typeClassName?: string;
}) {
  const caseType = useCaseTypeLabel(record);
  if (!caseType) return children;
  return (
    <span className="inline-flex max-w-full items-baseline gap-2">
      <span className={cn("whitespace-nowrap text-muted-foreground", typeClassName)}>
        {caseType}
      </span>
      <span aria-hidden className="h-3.5 w-px shrink-0 self-center bg-border" />
      <span className="min-w-0">{children}</span>
    </span>
  );
}
