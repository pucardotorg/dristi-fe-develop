"use client";

import { useCaseType } from "@/components/cases/use-case-type-label";
import {
  ClockIcon,
  DownloadIcon,
  Maximize2Icon,
  Minimize2Icon,
  MinusIcon,
  PlusIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { ProcessStatusText } from "@/components/process/process-table";
import { Button } from "@/components/ui/button";
import {
  DescriptionDetails,
  DescriptionList,
  DescriptionRow,
  DescriptionTerm,
} from "@/components/ui/description-list";
import { SegmentedControl, SegmentedControlItem } from "@/components/ui/segmented-control";
import { translateText } from "@/i18n/translate-text";
import { formatListingDate } from "@/lib/employee/hearings";
import { buildProcessDocument } from "@/lib/process/document";
import {
  activityOf,
  expiresTonight,
  expiryDay,
  formatShortDay,
  isUnsent,
  noticeKindLabel,
  processChannelLabel,
} from "@/lib/process/process";
import type { CourtProcess } from "@/lib/process/types";
import { cn } from "@/lib/utils";

export const ZOOM_STEPS = [0.75, 1, 1.25, 1.5] as const;

/**
 * The paper: a switcher when one row stands for several (a summons by RPAD and SMS), a
 * page toolbar, and the sheet on a sunken well. Meant as the one frame for every paper
 * the court reads; the facts rail and footer come from the dialog around it.
 */
export function ProcessPaperPane({
  process,
  group,
  zoom,
  full,
  onSwitch,
  onZoom,
  onToggleFull,
  onDownload,
}: {
  process: CourtProcess;
  /** The row's processes, when it stands for more than one. */
  group: CourtProcess[] | null;
  zoom: number;
  full: boolean;
  onSwitch: (id: string) => void;
  onZoom: (zoom: number) => void;
  onToggleFull: () => void;
  onDownload: () => void;
}) {
  const t = useTranslations();
  const step = ZOOM_STEPS.indexOf(zoom as (typeof ZOOM_STEPS)[number]);
  return (
    <section
      aria-label={t("processViewer_document")}
      className="flex min-w-0 flex-col gap-3 md:min-h-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        {group ? (
          <SegmentedControl
            type="single"
            size="compact"
            value={process.id}
            onValueChange={(next) => {
              if (next) onSwitch(next);
            }}
            aria-label={t("processViewer_paperForEachChannel")}
          >
            {group.map((entry) => (
              <SegmentedControlItem key={entry.id} value={entry.id}>
                {t(processChannelLabel(entry.channel))}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        ) : (
          <span />
        )}
        <div className="flex items-center gap-1">
          <span className="px-2 text-body-compact whitespace-nowrap text-muted-foreground tabular-nums">
            {t("processViewer_pageOf", { page: 1, pages: 1 })}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("processViewer_zoomOut")}
            disabled={step <= 0}
            onClick={() => onZoom(ZOOM_STEPS[step - 1])}
          >
            <MinusIcon aria-hidden />
          </Button>
          <span aria-live="polite" className="w-12 text-center text-body-compact tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("processViewer_zoomIn")}
            disabled={step >= ZOOM_STEPS.length - 1}
            onClick={() => onZoom(ZOOM_STEPS[step + 1])}
          >
            <PlusIcon aria-hidden />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("processViewer_download")}
            onClick={onDownload}
          >
            <DownloadIcon aria-hidden />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-pressed={full}
            aria-label={full ? t("processViewer_exitFullView") : t("processViewer_fullView")}
            onClick={onToggleFull}
          >
            {full ? <Minimize2Icon aria-hidden /> : <Maximize2Icon aria-hidden />}
          </Button>
        </div>
      </div>
      {/* Stacked on a phone, the well needs a height of its own; beside the rail it takes
          the column's. */}
      <div className="h-96 overflow-auto rounded-lg border border-hairline bg-surface-sunken p-4 md:h-auto md:min-h-0 md:flex-1 md:p-6">
        <ProcessSheet process={process} zoom={zoom} />
      </div>
    </section>
  );
}

function ProcessSheet({ process, zoom }: { process: CourtProcess; zoom: number }) {
  const t = useTranslations();
  const caseType = useCaseType(process);
  const paper = buildProcessDocument({ ...process, caseType });
  return (
    <article
      aria-label={t("processViewer_sheetLabel", {
        title: paper.title,
        caseNumber: paper.caseNumber,
      })}
      /* `zoom` scales the sheet and its text together, so the toolbar's percentage is
         what the page shows; the paper keeps its fixed facsimile colours in both themes. */
      style={{ zoom }}
      className="mx-auto flex w-full max-w-xl flex-col gap-4 border border-paper-border bg-paper p-8 text-body text-paper-foreground shadow-raised"
    >
      <p className="text-center text-body-compact">
        <strong>{paper.court}</strong>
        <br />
        {paper.caseLine}
        <br />
        {paper.caseName}
      </p>
      <h3 className="text-center text-title-s font-semibold">{paper.title}</h3>
      {paper.addressee ? <p>{paper.addressee}</p> : null}
      {paper.paragraphs.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      <p>{paper.channel}</p>
      <p className="text-paper-muted-foreground">{paper.dated}</p>
      <p className="text-right text-paper-muted-foreground">{paper.signature}</p>
    </article>
  );
}

/** The facts the decision needs, then a dated history. */
export function ProcessFactsRail({ process, today }: { process: CourtProcess; today: string }) {
  const t = useTranslations();
  const outcome = process.outcome;
  const kind = noticeKindLabel(process);
  return (
    <aside aria-label={t("processViewer_details")} className="flex min-w-0 flex-col gap-6">
      <DescriptionList>
        <DescriptionRow>
          <DescriptionTerm>{t("processViewer_status")}</DescriptionTerm>
          <DescriptionDetails>
            <ProcessStatusText process={process} />
            {isUnsent(process) ? (
              expiresTonight(process, today) ? (
                <span className="mt-1 flex items-center gap-1 text-warning-ink">
                  <ClockIcon aria-hidden className="size-3.5 shrink-0" />
                  {t("processViewer_expiresTonight")}
                </span>
              ) : (
                <span className="mt-1 block text-muted-foreground tabular-nums">
                  {t("processViewer_expiresEndOf", { day: formatShortDay(expiryDay(process)) })}
                </span>
              )
            ) : null}
          </DescriptionDetails>
        </DescriptionRow>
        {kind ? (
          <DescriptionRow>
            <DescriptionTerm>{t("processViewer_noticeType")}</DescriptionTerm>
            <DescriptionDetails>{t(kind)}</DescriptionDetails>
          </DescriptionRow>
        ) : null}
        <DescriptionRow>
          <DescriptionTerm>{t("processViewer_recipient")}</DescriptionTerm>
          <DescriptionDetails>{process.recipient}</DescriptionDetails>
        </DescriptionRow>
        <DescriptionRow>
          <DescriptionTerm>{t("processViewer_stepsBy")}</DescriptionTerm>
          <DescriptionDetails>{process.stepsBy}</DescriptionDetails>
        </DescriptionRow>
        <DescriptionRow>
          <DescriptionTerm>{t("processViewer_destination")}</DescriptionTerm>
          <DescriptionDetails>
            <span className="flex flex-col">
              <span>{t(processChannelLabel(process.channel))}</span>
              <span className="text-muted-foreground">{process.destination}</span>
            </span>
          </DescriptionDetails>
        </DescriptionRow>
        <DescriptionRow>
          <DescriptionTerm>{t("processViewer_hearing")}</DescriptionTerm>
          <DescriptionDetails className="tabular-nums">
            {formatListingDate(process.hearingDate)}
          </DescriptionDetails>
        </DescriptionRow>
        <DescriptionRow>
          <DescriptionTerm>{t("processViewer_order")}</DescriptionTerm>
          <DescriptionDetails className="tabular-nums">
            {t("processViewer_orderOf", { day: formatListingDate(process.issuedOn) })}
          </DescriptionDetails>
        </DescriptionRow>
        {outcome?.comment ? (
          <DescriptionRow>
            <DescriptionTerm>{t("processViewer_comment")}</DescriptionTerm>
            <DescriptionDetails>{outcome.comment}</DescriptionDetails>
          </DescriptionRow>
        ) : null}
        {outcome?.fileName ? (
          <DescriptionRow>
            <DescriptionTerm>{t("processViewer_file")}</DescriptionTerm>
            <DescriptionDetails className="break-all">{outcome.fileName}</DescriptionDetails>
          </DescriptionRow>
        ) : null}
      </DescriptionList>
      <section aria-label={t("processViewer_activity")}>
        <ol className="flex flex-col gap-2 border-t border-hairline pt-4 text-body-compact">
          {activityOf(process).map((line) => (
            <li key={`${line.label}-${line.on}`} className="flex gap-3">
              <span className="w-16 shrink-0 text-muted-foreground tabular-nums">
                {formatShortDay(line.on)}
              </span>
              <span className={cn(line.tone === "error" && "text-destructive-ink")}>
                {t(line.label)}
                {line.detail ? ` · ${translateText(t, line.detail)}` : null}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </aside>
  );
}
