"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { ListingDateField } from "@/components/employee/listing-date-field";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import type { LifecycleApplication } from "@/lib/applications/lifecycle";
import { partiesLabel, type CaseRecord } from "@/lib/cases/types";
import { applicationOrderHref } from "@/lib/employee/application-order-decision";
import { nextApplicationOrderKey } from "@/lib/employee/application-order-draft";
import {
  applicationOutcomeGaps,
  applicationWorkflow,
  initialApplicationOutcome,
  setApplicationOutcome,
  type ApplicationOutcome,
} from "@/lib/employee/application-outcome";
import { isoDay } from "@/lib/employee/hearings";
import { orderDraftKey } from "@/lib/employee/order-door";
import { EMPTY_ORDER_DRAFT, type OrderDraft } from "@/lib/employee/order-draft";
import { readOrderDraft, writeOrderDraft } from "@/lib/employee/order-drafts";
import { richTextFromPlain } from "@/lib/employee/order-text";
import { markOrderReady, readOrderSigning } from "@/lib/employee/order-signing";
import {
  noteOrderDraft,
  sendOrderForSigning,
  setOrderWorkflowComplete,
} from "@/lib/employee/pending-orders";
import { useTranslations } from "next-intl";

/** What the panel asked for, as the quick order passes it. */
export type QuickOrderRequest = {
  /** "Onboard and list": what the order is, named. */
  title: string;
  /** The court's standard words for it, editable. */
  text: string;
  /** The panel's answers, written into the order's Application item. */
  answers: Partial<ApplicationOutcome>;
  /** An acceptance that moves the hearing (Postpone, Advance) asks for the new date. */
  needsHearingDate?: boolean;
};

/**
 * The order on an application in a few words, passed without leaving the Applications
 * pop-up (owner, 2026-10-22: the quick order "which let them continue faster onto the
 * next application", with the full order screen a button away).
 *
 * Inline under the panel's choice (owner, 2026-11-30): the ruling and its words are read
 * together, and the act sits beside the choice instead of in a pop-up over the dialog.
 * It is keyed by its request, so a changed choice or date starts from the court's
 * standard words again.
 *
 * The primary writes a real order under the application's next order key, as the order
 * screen would: its words, the panel's answers as its Application item, its line in
 * Pending orders, sent for signing, its order data complete. It is **sent for signing**
 * by everyone, the magistrate included, after the order screen's confirmation (SND-01):
 * an order is signed from Pending orders, one at a time or several at once, with Aadhaar
 * e-sign or a DSC (order-generation `SGN-02`, `SGN-03`, `SGN-05`; owner, 2026-11-30,
 * replacing signing it here). Once signed there, `ApplicationOrderTriggers` moves the
 * application. The panel's one *Open in order screen* (its footer)
 * saves the same order as a draft, not sent, and goes there (`QuickOrderHandle`).
 */
/** What the panel can ask of the order under its choice. */
export type QuickOrderHandle = {
  /** Save these words and answers as a draft, not sent, and open the order screen. */
  openInOrderScreen: () => void;
};

export function ApplicationQuickOrder({
  ref,
  application,
  record,
  request,
  on,
  hearing,
  view,
  onDone,
}: {
  /** The panel's one way to the order screen carries these words there. */
  ref?: React.Ref<QuickOrderHandle>;
  application: LifecycleApplication;
  record: CaseRecord;
  request: QuickOrderRequest;
  /** Today, `YYYY-MM-DD`. */
  on: string;
  hearing: { day: string | undefined };
  /** The list being worked, carried to the order screen for the way back. */
  view: string;
  onDone: (message: string) => void;
}) {
  const t = useTranslations();
  const router = useRouter();
  const textId = React.useId();
  const dateId = React.useId();
  const [text, setText] = React.useState(request.text);
  const [nextHearing, setNextHearing] = React.useState<Date | undefined>(undefined);
  const [asking, setAsking] = React.useState(false);
  const nextDay = nextHearing ? isoDay(nextHearing) : "";
  const key = nextApplicationOrderKey(application);
  const href = applicationOrderHref(application.id, undefined, view);
  const outcome = setApplicationOutcome(initialApplicationOutcome(), request.answers);
  const answered =
    applicationOutcomeGaps(
      application.status === "pending-review" ? outcome : { ...outcome, onboard: "yes" },
      Boolean(applicationWorkflow(application.type)),
    ).length === 0;
  const ready =
    answered &&
    text.trim().length > 0 &&
    (!request.needsHearingDate || (nextDay !== "" && nextDay > on));

  /** The order as the order screen opens on it: these words, and the item's answers. */
  function draft(): OrderDraft {
    const lines = text
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean);
    const current = readOrderDraft(orderDraftKey(key), EMPTY_ORDER_DRAFT);
    return {
      ...current,
      applicationOutcome: outcome,
      body: {
        html: lines.map((line) => richTextFromPlain(line).html).join(""),
        text: lines.join("\n"),
      },
      ...(request.needsHearingDate && nextDay ? { next: "list" as const, nextDate: nextDay } : {}),
    };
  }

  function pass() {
    if (!ready) return;
    const meta = {
      key,
      heading: partiesLabel(record),
      caseNumber: record.caseNumber,
      origin: `Application · ${application.typeLabel}`,
      orderHref: href,
    };
    /* Pending orders, its page and the triggers read the order screen's draft. */
    writeOrderDraft(orderDraftKey(key), draft());
    noteOrderDraft(meta);
    sendOrderForSigning(meta);
    markOrderReady(key);
    setOrderWorkflowComplete(key, true, readOrderSigning());
    onDone(t("applicationQuickOrder_sentToTheMagistrateForSigning"));
  }

  function openInOrderScreen() {
    /* Saved, not sent: the order screen opens on these words and these answers. */
    writeOrderDraft(orderDraftKey(key), draft());
    router.push(href);
  }
  React.useImperativeHandle(ref, () => ({ openInOrderScreen }));

  return (
    <div className="flex flex-col gap-4">
      <Field>
        <FieldLabel htmlFor={textId}>{t("applicationQuickOrder_order")}</FieldLabel>
        <Textarea
          id={textId}
          value={text}
          rows={4}
          onChange={(event) => setText(event.target.value)}
          className="min-h-24"
        />
      </Field>
      {request.needsHearingDate ? (
        <ListingDateField
          id={dateId}
          label={t("applicationQuickOrder_nextHearing")}
          value={nextHearing}
          on={on}
          hearing={hearing}
          onChange={setNextHearing}
        />
      ) : null}
      <Button type="button" className="w-full" disabled={!ready} onClick={() => setAsking(true)}>
        {t("applicationQuickOrder_sendForSigning")}
      </Button>
      {/* SND-01: sending asks first, in the order screen's own words. */}
      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("orderEditor_sendThisOrderForSigning")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("orderEditor_itGoesToTheMagistrateIn")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common_back")}</AlertDialogCancel>
            <AlertDialogAction onClick={pass}>{t("orderEditor_sendForSigning")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
