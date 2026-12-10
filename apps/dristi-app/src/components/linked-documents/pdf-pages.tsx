"use client";

import * as React from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { DownloadIcon, EyeOffIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { PdfPage, pdfjs } from "@/components/cases/pdf-viewer";
import { PageOutcome } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { RunScrollContext } from "./run-scroll";

/**
 * A stored PDF as its pages, laid into the linked document viewer's one scroll: each page
 * a sheet of its own, a gap between them, nothing that scrolls on its own. Each page is
 * marked `data-run-page`, which is how the viewer counts pages and knows the one you are
 * on. Pages draw only as they near the view, so a long file opens as fast as a short one.
 *
 * A file the browser cannot draw is a neutral dead end on the paper's sheet, with the way
 * out: Download, to open it on the device (the DS DocumentViewer's failure state).
 */
export function PdfPages({
  src,
  title,
  onDownload,
}: {
  src: string;
  title: string;
  /** Save the file; without it, the failure says so and offers nothing. */
  onDownload?: () => void;
}) {
  const t = useTranslations();
  const scrollRef = React.useContext(RunScrollContext);
  const fallbackRef = React.useRef<HTMLDivElement | null>(null);
  const holderRef = React.useRef<HTMLDivElement | null>(null);
  const [loaded, setLoaded] = React.useState<{
    src: string;
    doc: PDFDocumentProxy | null;
  } | null>(null);
  const [aspect, setAspect] = React.useState(1 / Math.SQRT2);
  const [width, setWidth] = React.useState(0);
  const doc = loaded?.src === src ? loaded.doc : null;
  const failed = loaded?.src === src && loaded.doc === null;

  React.useEffect(() => {
    let cancelled = false;
    let destroy: (() => Promise<void>) | null = null;
    (async () => {
      try {
        const lib = await pdfjs();
        /* Unmounted while pdf.js loaded: start nothing (review on PR #93). */
        if (cancelled) return;
        const task = lib.getDocument({ url: src });
        destroy = () => task.destroy();
        const next = await task.promise;
        if (cancelled) return;
        const first = await next.getPage(1);
        const base = first.getViewport({ scale: 1 });
        if (cancelled) return;
        setAspect(base.width / base.height);
        setLoaded({ src, doc: next });
      } catch {
        if (!cancelled) setLoaded({ src, doc: null });
      }
    })();
    return () => {
      cancelled = true;
      void destroy?.();
    };
  }, [src]);

  React.useEffect(() => {
    const node = holderRef.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={holderRef} role="document" aria-label={title} className="flex w-full flex-col gap-4">
      {failed ? (
        <div className="flex aspect-[1/1.414] w-full items-center justify-center rounded-md bg-paper ring-1 ring-hairline">
          <PageOutcome
            tone="neutral"
            icon={EyeOffIcon}
            as="p"
            still
            title={t("linkedDocuments_cannotShow")}
            body={onDownload ? t("linkedDocuments_downloadToOpen") : undefined}
            action={
              onDownload ? (
                <Button type="button" variant="outline" onClick={onDownload}>
                  <DownloadIcon data-icon="inline-start" aria-hidden />
                  {t("linkedDocuments_download")}
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : !doc ? (
        <div
          role="status"
          className="flex aspect-[1/1.414] w-full items-center justify-center gap-2 rounded-md bg-paper text-body-compact text-muted-foreground ring-1 ring-hairline"
        >
          <Spinner aria-hidden />
          {t("pdfViewer_loadingDocument")}
        </div>
      ) : width > 0 ? (
        Array.from({ length: doc.numPages }, (_, index) => index + 1).map((number) => (
          <div
            key={number}
            data-run-page={number}
            className="rounded-sm shadow-[var(--shadow-raised),var(--shadow-overlay)]"
          >
            <PdfPage
              doc={doc}
              number={number}
              width={width}
              aspect={aspect}
              root={scrollRef ?? fallbackRef}
            />
          </div>
        ))
      ) : null}
    </div>
  );
}
