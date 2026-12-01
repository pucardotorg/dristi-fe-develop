"use client";

import { DownloadIcon, FileQuestionIcon, PlugZapIcon, TriangleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Identifier } from "@/components/chrome/identifier";
import { useCourtToday } from "@/components/employee/use-court-today";
import { ProcessFactsRail, ProcessSheet } from "@/components/process/process-viewer";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { PAGE_GUTTER, PAGE_SUBTITLE, PAGE_TITLE } from "@/components/shell/page-frame";
import { downloadProcesses } from "@/lib/process/document";
import { processChannelLabel, processTypeLabel } from "@/lib/process/process";
import { useProcesses } from "@/lib/process/use-processes";
import { cn } from "@/lib/utils";

/**
 * A process opened from the returns form in a tab of its own: the paper on a sunken
 * well, the facts beside it. Read-only; the acts stay on Process management.
 */
export function ProcessDocumentScreen({ id }: { id: string }) {
  const t = useTranslations();
  const today = useCourtToday();
  const { rows, load } = useProcesses();
  const process = rows.find((row) => row.id === id);

  if (load.state === "loading") {
    return (
      <div className={cn("flex min-w-0 flex-1 flex-col gap-6", PAGE_GUTTER)} aria-busy="true">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (!process) {
    const notConnected = load.state === "not-connected";
    const failed = load.state === "failed";
    return (
      <div className={cn("flex min-w-0 flex-1 flex-col", PAGE_GUTTER)}>
        <section className="rounded-xl border border-hairline bg-card p-6 shadow-raised">
          <Empty className="border-0 p-0">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                {notConnected ? (
                  <PlugZapIcon aria-hidden />
                ) : failed ? (
                  <TriangleAlertIcon aria-hidden />
                ) : (
                  <FileQuestionIcon aria-hidden />
                )}
              </EmptyMedia>
              <EmptyTitle className="text-title-s font-semibold">
                {notConnected
                  ? t("processScreen_notConnectedTitle")
                  : failed
                    ? t("processScreen_loadFailedTitle")
                    : t("processDocument_notFoundTitle")}
              </EmptyTitle>
              <EmptyDescription className="text-body">
                {notConnected
                  ? t("processScreen_notConnectedDescription")
                  : failed
                    ? t("processScreen_loadFailedDescription")
                    : t("processDocument_notFoundDescription")}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </section>
      </div>
    );
  }

  return (
    <div className={cn("flex min-w-0 flex-1 flex-col gap-6", PAGE_GUTTER)}>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className={cn(PAGE_TITLE, "text-balance")}>{t(processTypeLabel(process.type))}</h1>
          <p className={cn(PAGE_SUBTITLE, "flex flex-wrap items-center gap-x-2 tabular-nums")}>
            <Identifier value={process.caseNumber} label={t("processReturns_caseNumber")} />
            <span aria-hidden>·</span>
            <span>{process.caseName}</span>
            <span aria-hidden>·</span>
            <span>{t(processChannelLabel(process.channel))}</span>
          </p>
        </div>
        <Button variant="outline" onClick={() => downloadProcesses([process])}>
          <DownloadIcon aria-hidden />
          {t("processViewer_download")}
        </Button>
      </header>
      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="min-w-0 overflow-auto rounded-xl border border-hairline bg-surface-sunken p-4 md:p-8">
          <ProcessSheet process={process} zoom={1} />
        </div>
        <div className="rounded-xl border border-hairline bg-card p-6 shadow-raised">
          <ProcessFactsRail process={process} today={today} />
        </div>
      </div>
    </div>
  );
}
