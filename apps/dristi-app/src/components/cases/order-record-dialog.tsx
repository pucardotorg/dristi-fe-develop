"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { ArrowLeftIcon, DownloadIcon, XIcon } from "lucide-react";

import { PdfViewer } from "@/components/cases/pdf-viewer";
import { FlowDialogContent } from "@/components/chrome/flow-dialog";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { type OrderRecord } from "@/lib/cases/orders";
import { formatCaseDate } from "@/lib/cases/types";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

/**
 * Opening an order shows the order (ORD-03): a tall dialog, a little short of
 * the screen so the case stays visible behind it, holding the PDF, Download
 * and close. The slim bar names the document, which a dialog needs anyway.
 *
 * It opens over whatever the reader was on (owner and lead designer, Nov 30):
 * the Orders tab, any other tab through `?order=` (`CaseLinkedOrder`), or, when
 * the link sits inside another record's dialog, as a step of that dialog with a
 * way back (`OrderRecordView` with `onBack`), never a second dialog on top.
 *
 * Every order has its signed copy (`ordersFile`; owner, 2026-10-23): there is no "not
 * uploaded yet" state to show.
 */
export function OrderRecordDialog({
  order,
  onOpenChange,
  returnFocusRef,
}: {
  order: OrderRecord | null;
  onOpenChange: (open: boolean) => void;
  /** Where focus goes on close, for a dialog opened without a trigger of its own. */
  returnFocusRef?: RefObject<HTMLElement | null>;
}) {
  return (
    <Dialog open={Boolean(order)} onOpenChange={onOpenChange}>
      <FlowDialogContent
        outsideCloses
        showCloseButton={false}
        className={cn(
          "flex flex-col gap-0 overflow-hidden p-0",
          order?.issuedDocument?.href
            ? "h-[calc(100dvh---spacing(12))] sm:max-w-5xl"
            : "max-h-[calc(100dvh---spacing(12))] sm:max-w-2xl",
        )}
        onCloseAutoFocus={(event) => {
          const opener = returnFocusRef?.current;
          if (!opener?.isConnected) return;
          event.preventDefault();
          opener.focus();
        }}
      >
        {order ? <OrderRecordView order={order} /> : null}
      </FlowDialogContent>
    </Dialog>
  );
}

/**
 * The order itself: the slim bar, then the PDF. Inside another record's dialog
 * it is that dialog's second step, and `onBack` adds the way back at the
 * footer's left, as in every other stepped dialog (the hearings pop-up). The
 * close button there belongs to the host, which steps back first.
 */
export function OrderRecordView({
  order,
  onBack,
  backLabel,
}: {
  order: OrderRecord;
  onBack?: () => void;
  /** Names where the way back goes ("Back to the application"). */
  backLabel?: string;
}) {
  const t = useTranslations();
  const doc = order.issuedDocument;
  const titleRef = useRef<HTMLHeadingElement | null>(null);

  /* A step inside one dialog is invisible to a screen reader, so the order's
     title takes focus on arrival (ACCESSIBILITY 5). Only as a step: a dialog
     of its own already moves focus in. */
  useEffect(() => {
    if (onBack) titleRef.current?.focus();
  }, [onBack]);

  return (
    <>
      <div className="flex shrink-0 items-center gap-2 border-b border-hairline py-3 pr-3 pl-6">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <DialogTitle
            ref={titleRef}
            tabIndex={-1}
            className="text-body-compact font-semibold text-pretty outline-none sm:truncate"
          >
            {order.title}
          </DialogTitle>
          <DialogDescription className="text-caption font-medium tabular-nums text-muted-foreground">
            {formatCaseDate(order.issuedOn)}
          </DialogDescription>
        </div>
        {doc?.href ? (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon-sm" asChild>
                  <a href={doc.href} download aria-label={t("orderRecordDialog_download")}>
                    <DownloadIcon aria-hidden />
                  </a>
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">{t("orderRecordDialog_download")}</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        ) : null}
        <DialogClose asChild>
          <Button type="button" variant="ghost" size="icon-sm">
            <XIcon aria-hidden />
            <span className="sr-only">{t("common_close")}</span>
          </Button>
        </DialogClose>
      </div>
      {doc?.href ? (
        <PdfViewer
          key={`${doc.href}#${doc.page ?? 1}`}
          src={doc.href}
          /* The sample orders are single pages of one compiled file. */
          pages={doc.page ? { from: doc.page, to: doc.page } : undefined}
          title={order.title}
          className="min-h-0 flex-1 rounded-none"
        />
      ) : null}
      {onBack ? (
        <DialogFooter className="mx-0 mb-0 shrink-0 sm:justify-start">
          <Button type="button" variant="outline" onClick={onBack}>
            <ArrowLeftIcon data-icon="inline-start" aria-hidden />
            {backLabel}
          </Button>
        </DialogFooter>
      ) : null}
    </>
  );
}

/**
 * A record dialog's order step: whether it is showing, and the way in and out.
 * Stepping back returns focus to the control that opened the order, which a
 * screen-reader or keyboard reader would otherwise lose (ACCESSIBILITY 5).
 */
export function useOrderStep() {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  const returning = useRef(false);
  const show = useCallback(() => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setOpen(true);
  }, []);
  const back = useCallback(() => {
    returning.current = true;
    setOpen(false);
  }, []);
  /* In the commit that shows the record again, before the dialog's focus trap
     sees the order's title go and falls back to the dialog itself. */
  useLayoutEffect(() => {
    if (open || !returning.current) return;
    returning.current = false;
    opener.current?.focus();
  }, [open]);
  return { open, show, back, reset: () => setOpen(false) };
}
