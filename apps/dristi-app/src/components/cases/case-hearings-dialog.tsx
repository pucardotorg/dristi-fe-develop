"use client";

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { ArrowLeftIcon } from "lucide-react";

import { CaseTypeInline } from "@/components/cases/case-type-inline";
import { HearingDetail, HearingsList } from "@/components/cases/hearings-register";
import { FlowDialogContent } from "@/components/chrome/flow-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { hearingRecords } from "@/lib/cases/hearing-record";
import { findPublishedOrder } from "@/lib/cases/orders";
import { OrderRecordView, useOrderStep } from "@/components/cases/order-record-dialog";
import { cn } from "@/lib/utils";
import type { CaseRecord } from "@/lib/cases/types";
import { Identifier } from "@/components/chrome/identifier";
import { useTranslations } from "next-intl";

/**
 * The hearings pop-up, opened from a hearing link (Linked hearing, a Case
 * History hearing row). §5.4 left the PRD in v1.24; the links stay. One
 * dialog, two steps: the list, then one hearing. Close, Escape, a click outside
 * and the back control all step out of the hearing first; from the list they
 * close the dialog.
 *
 * Opened by a link that names one hearing, it shows that hearing alone, and
 * closing it lands back where the link was, as a linked order does (owner,
 * Dec 2). That reader never asked for the list, so there is no step to it.
 */
export function CaseHearingsDialog({
  record,
  open,
  onOpenChange,
  triggerRef,
  initialHearingId = null,
}: {
  record: CaseRecord;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  triggerRef: RefObject<HTMLElement | null>;
  /** Opens straight onto one hearing, for a link that names it. */
  initialHearingId?: string | null;
}) {
  const t = useTranslations();
  const hearings = useMemo(() => hearingRecords(record), [record]);
  const [openId, setOpenId] = useState<string | null>(initialHearingId);
  const openHearing = hearings.find((item) => item.id === openId) ?? null;
  /* The hearing's order, read as a third step (owner, Dec 2): it used to move
     the reader to the Orders tab, closing the pop-up. */
  const orderStep = useOrderStep();
  const hearingOrder = useMemo(
    () =>
      orderStep.open && openHearing?.order
        ? findPublishedOrder(record, openHearing.order.id)
        : null,
    [orderStep.open, openHearing, record],
  );
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const linked = initialHearingId !== null;

  /* A step change inside one dialog is invisible to a screen reader, so the
     hearing's heading takes focus on arrival (ACCESSIBILITY 5). */
  useEffect(() => {
    if (open && openId) headingRef.current?.focus();
  }, [open, openId]);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        /* Closing an order steps back to its hearing; closing a hearing opened
           from the list steps back to the list. */
        if (!next && hearingOrder) {
          orderStep.back();
          return;
        }
        if (!next && openHearing && !linked) {
          setOpenId(null);
          return;
        }
        onOpenChange(next);
      }}
    >
      <FlowDialogContent
        outsideCloses
        /* The order step brings its own bar, close included. */
        showCloseButton={!hearingOrder}
        className={cn(
          "flex flex-col gap-0 overflow-hidden p-0",
          hearingOrder
            ? "h-[calc(100dvh---spacing(12))] sm:max-w-5xl"
            : "max-h-[calc(100dvh---spacing(12))] sm:max-w-3xl",
        )}
        onCloseAutoFocus={(event) => {
          const trigger = triggerRef.current;
          if (!trigger?.isConnected) return;
          event.preventDefault();
          trigger.focus();
        }}
        onEscapeKeyDown={(event) => {
          if (hearingOrder) {
            event.preventDefault();
            orderStep.back();
          } else if (openHearing && !linked) {
            event.preventDefault();
            setOpenId(null);
          }
        }}
      >
        {/* The order takes the dialog's full height, as it does on its own. */}
        {hearingOrder ? (
          <OrderRecordView
            order={hearingOrder}
            onBack={orderStep.back}
            backLabel={t("caseHearingsDialog_backToTheHearing")}
          />
        ) : null}
        <div className={cn("flex min-h-0 flex-1 flex-col", hearingOrder && "hidden")}>
          <DialogHeader className="gap-1 border-b border-hairline px-6 py-4 text-left">
            <DialogTitle className="text-title-s font-semibold">
              {t("caseHearingsDialog_hearings")}
            </DialogTitle>
            <p className="text-caption font-medium text-muted-foreground">
              <CaseTypeInline record={record}>
                <Identifier value={record.caseNumber} label={t("caseHearingsDialog_caseNumber")} />
              </CaseTypeInline>
            </p>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-4">
            {openHearing ? (
              <HearingDetail
                hearing={openHearing}
                onOpenOrder={openHearing.order ? orderStep.show : undefined}
                headingRef={headingRef}
              />
            ) : (
              <HearingsList hearings={hearings} onOpen={(hearing) => setOpenId(hearing.id)} />
            )}
          </div>
          {/* The way back is the footer's left, as in every other stepped dialog. */}
          {openHearing && !linked ? (
            <DialogFooter className="mx-0 mb-0 shrink-0 sm:justify-start">
              <Button type="button" variant="outline" onClick={() => setOpenId(null)}>
                <ArrowLeftIcon data-icon="inline-start" aria-hidden />
                {t("caseHearingsDialog_allHearings")}
              </Button>
            </DialogFooter>
          ) : null}
        </div>
      </FlowDialogContent>
    </Dialog>
  );
}
