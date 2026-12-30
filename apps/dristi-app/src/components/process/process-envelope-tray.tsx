"use client";

import { XIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Identifier } from "@/components/chrome/identifier";
import { useCourtText } from "@/components/court/court-provider";
import { Button } from "@/components/ui/button";
import type { CourtProcess } from "@/lib/process/types";

/**
 * The envelopes picked so far, as chips on a well above the list. The clerk types the
 * number off each envelope and presses Enter; the chip arriving is the confirmation, and
 * the pile survives every search. Shown only while it holds something.
 */
export function ProcessEnvelopeTray({
  cases,
  onRemove,
  onClear,
}: {
  cases: { caseNumber: string; processes: CourtProcess[] }[];
  onRemove: (caseNumber: string) => void;
  onClear: () => void;
}) {
  const t = useTranslations();
  const courtText = useCourtText();
  if (cases.length === 0) return null;
  return (
    <section
      aria-label={t("processTray_envelopesPicked")}
      className="flex items-start gap-3 rounded-lg bg-surface-sunken p-3"
    >
      <ul className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
        {cases.map((entry) => (
          <li key={entry.caseNumber}>
            {/* 40px below `md` (ACCESSIBILITY §8); the chips' own 32px above it. */}
            <span className="flex h-10 items-center gap-1.5 rounded-md bg-card pl-2.5 pr-1 text-caption md:h-8">
              <Identifier
                value={entry.caseNumber}
                label={t("processTray_caseNumber")}
                copyable={false}
              />
              {entry.processes.length > 1 ? (
                <span className="tabular-nums text-muted-foreground">
                  {entry.processes.length}
                  <span className="sr-only"> {t("processTray_envelopes")}</span>
                </span>
              ) : null}
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                className="max-md:size-10"
                aria-label={t("processTray_takeOut", { caseNumber: courtText(entry.caseNumber) })}
                onClick={() => onRemove(entry.caseNumber)}
              >
                <XIcon aria-hidden />
              </Button>
            </span>
          </li>
        ))}
      </ul>
      <Button type="button" variant="ghost" className="shrink-0 md:h-8" onClick={onClear}>
        {t("processTray_clearSelection")}
      </Button>
    </section>
  );
}
