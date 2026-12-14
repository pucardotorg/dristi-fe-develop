"use client";

import { useTranslations } from "next-intl";

import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * A blank page of skeleton lines naming the document, shown in the sandbox in place of a
 * sample PDF (Anshumanth, design repo PR 190, 2026-11-26). Sample PDFs look like real
 * filings, so reviewers comment on their court name and district instead of on the
 * screen. Against the backend the real PDF shows; Download and Full view still hand
 * over the sample file.
 */
export function DocumentPlaceholderPage({
  title,
  className,
}: {
  title: string;
  className?: string;
}) {
  const t = useTranslations();
  return (
    <ScrollArea type="always" className={cn("size-full", className)}>
      <div className="flex justify-center p-4 md:pointer-fine:p-6 md:landscape:p-6">
        <div className="relative flex aspect-[1/1.414] w-full max-w-3xl flex-col gap-8 overflow-hidden rounded-md bg-card p-8 shadow-raised md:pointer-fine:p-12 md:landscape:p-12">
          <div aria-hidden className="flex flex-col items-center gap-3">
            <Skeleton className="h-4 w-1/2 motion-reduce:animate-none" />
            <Skeleton className="h-3 w-1/3 motion-reduce:animate-none" />
          </div>
          <div aria-hidden className="flex flex-col gap-3">
            {PLACEHOLDER_LINES.map((width, index) =>
              width ? (
                <Skeleton
                  // A fixed list that never reorders: its place is its identity.
                  key={index}
                  className="h-3 motion-reduce:animate-none"
                  style={{ width: `${width}%` }}
                />
              ) : (
                <div key={index} className="h-3" />
              ),
            )}
          </div>
          {/* High on the page, so it shows without scrolling the pane. */}
          <p className="absolute inset-x-0 top-[18%] flex justify-center px-6 text-center text-body font-medium text-foreground">
            <span className="rounded-lg bg-card px-4 py-2">
              {t("casesCaseFile_titleWillAppearHere", { title })}
            </span>
          </p>
        </div>
      </div>
    </ScrollArea>
  );
}

/** Line widths for the placeholder page; 0 is a paragraph break. */
const PLACEHOLDER_LINES = [
  40, 100, 96, 100, 92, 64, 0, 100, 94, 100, 88, 100, 72, 0, 100, 97, 100, 90, 55, 0, 100, 93, 100,
  60,
];
