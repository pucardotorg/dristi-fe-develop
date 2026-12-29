"use client";

import { useCaseType } from "@/components/cases/use-case-type-label";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileXIcon, KeyboardIcon, PanelRightOpenIcon, Trash2Icon, Undo2Icon } from "lucide-react";

import { CaseTypeLine } from "@/components/cases/case-type-line";
import { Identifier } from "@/components/chrome/identifier";
import {
  RichTextField,
  RichTextValueView,
  type RichTextSuggestion,
  type RichTextValue,
} from "@/components/cases/rich-text-field";
import {
  OrderTemplatesDialog,
  useShortcutSuggestion,
} from "@/components/employee/order-shortcuts-dialog";
import {
  EvidenceView,
  startEvidenceRecord,
  useHearingEvidence,
  type EvidenceContext,
} from "@/components/employee/evidence-view";
import {
  ApplicationsSection,
  AttendanceSection,
  NextHearingStrip,
  OrderDataLabel,
  type ComposerApplication,
  type ComposerFact,
} from "@/components/employee/order-sections";
import { OrderCasePanel } from "@/components/employee/order-case-panel";
import {
  LinkedDocumentViewer,
  type ViewerDocument,
} from "@/components/linked-documents/linked-document-viewer";
import { saveText } from "@/lib/linked-documents/save";
import {
  ApplicationOutcomeDialog,
  type ApplicationOutcomeSubject,
} from "@/components/employee/application-outcome-dialog";
import {
  applicationOutcomeGaps,
  initialApplicationOutcome,
  type ApplicationOutcome,
} from "@/lib/employee/application-outcome";
import { ItemsSection, OrderItemForm } from "@/components/employee/order-items";
import { OrderSaveIndicator } from "@/components/employee/order-save-indicator";
import { useCourt } from "@/components/court/court-provider";
import { useOrderSigning } from "@/components/employee/use-order-signing";
import { usePendingOrders } from "@/components/employee/use-pending-orders";
import { PANEL_CLASS } from "@/components/shell/panel";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { appendShortcut } from "@/lib/employee/order-shortcuts";
import { derivedOrderTitle, orderTitle } from "@/lib/employee/order-title";
import { unsignedCount } from "@/lib/employee/hearing-evidence";
import { SegmentedControl, SegmentedControlItem } from "@/components/ui/segmented-control";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useIsWide } from "@/hooks/use-min-width";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ListingApplicationDecision } from "@/lib/employee/listing-applications";
import {
  createItemBlock,
  missingMandatory,
  type ComposerContext,
  type ItemBlock,
} from "@/lib/employee/order-composer";
import {
  attendanceRecital,
  EMPTY_ORDER_DRAFT,
  nextListingRecital,
  orderSendGaps,
  type Appearance,
  type OrderDraft,
  type OrderRecitalLine,
  type OrderSendGap,
  type OrderType,
} from "@/lib/employee/order-draft";
import {
  catalogueConflict,
  orderTemplate,
  unavailableReason,
  type OrderTemplate,
  type OrderTemplateId,
} from "@/lib/employee/order-templates";
import {
  isNumberingItem,
  numberedDocuments,
  numberingReason,
} from "@/lib/employee/order-numbering";
import { markOrderReady, returnOrderToDraft } from "@/lib/employee/order-signing";
import {
  moveOrderBackToDraft,
  noteOrderDraft,
  noteOrderTextEdited,
  nextDraftOrder,
  pendingOrderHref,
  pendingOrdersHref,
  pendingOrderStage,
  removePendingOrder,
  sendOrderForSigning,
  type PendingOrderMeta,
  type PendingOrderStage,
} from "@/lib/employee/pending-orders";
import { companionLabel, orderTypeLabel, orderTypeOf } from "@/lib/employee/order-type";
import { linksForType } from "@/lib/employee/order-links";
import type { CaseTypeCode } from "@/lib/cases/case-type";
import type { OrderTypeRules } from "@/lib/court/profiles";
import { cn } from "@/lib/utils";
import {
  ConfirmMark,
  IrreversibleNote,
  notify,
  StatusFieldError,
  useRefusal,
} from "@/components/feedback";
import { useTranslations } from "next-intl";
import { translateText } from "@/i18n/translate-text";

/* ───────────────────────────────── the header ───────────────────────────────── */

/**
 * The order screen's head band: the cause title and the listing's facts, then what to work
 * on and the way on (order screen v6, owner 2026-11-23: one switch in the header, beside
 * Next case — no bar of toggles under it).
 */
export function OrderEditorHeader({
  heading,
  facts,
  actions,
  navAction,
}: {
  heading: string;
  facts: ComposerFact[];
  /** The Order · Order data · Record statements switch, before the way on. */
  actions?: React.ReactNode;
  navAction?: React.ReactNode;
}) {
  return (
    <header
      data-order-head=""
      className="flex shrink-0 flex-col gap-3 border-b border-hairline bg-card px-4 py-4 md:px-8 lg:flex-row lg:items-center lg:justify-between lg:gap-6"
    >
      <div className="flex min-w-0 flex-col gap-2">
        <h1 className="min-w-0 text-title font-semibold text-balance">{heading}</h1>
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-6 gap-y-1">
          {facts.map((fact) => (
            <p key={fact.label} className="flex min-w-0 items-baseline gap-2 text-body-compact">
              <span className="text-muted-foreground">{fact.label}</span>
              {fact.record ? (
                <CaseTypeLine record={fact.record} typeClassName="text-body-compact">
                  <Identifier
                    value={fact.value}
                    caseType={fact.record.caseType}
                    label={fact.label.toLowerCase()}
                  />
                </CaseTypeLine>
              ) : fact.identifier ? (
                <Identifier value={fact.value} label={fact.label.toLowerCase()} />
              ) : (
                <span className="tabular-nums">{fact.value}</span>
              )}
            </p>
          ))}
        </div>
      </div>
      {actions || navAction ? (
        <div className="flex min-w-0 shrink-0 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          {actions}
          {navAction}
        </div>
      ) : null}
    </header>
  );
}

/* ───────────────────────────────── the paper ────────────────────────────────── */

export type OrderPaperFrame = {
  /** The court, centred at the head of the page. */
  courtLine: string;
  /** Case number, cause title and the day. */
  subLine: string;
  /** Who signs, at the foot of the page. */
  signatory: string;
};

/* The page's own margins, shared by the fixed lines and the typed text so the three read
   as one column of one document. */
const PAGE_X = "px-6 md:px-12";

/**
 * The parts of the order that are entered, not typed (owner, 2026-10-14: "bring the
 * attendance and the next hearing details into the main order"): who appeared opens the
 * page under the court's heading, and when the matter comes back closes it above the
 * signature. While drafting they are the fields themselves; once sent, the lines they
 * print.
 */
export type OrderPaperParts = {
  attendance?: React.ReactNode;
  nextHearing?: React.ReactNode;
};

function PaperHead({
  frame,
  attendance,
}: {
  frame: OrderPaperFrame;
  attendance?: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col pt-8 md:pt-12", PAGE_X)}>
      <div className="flex flex-col items-center gap-1 text-center">
        <p className="text-body-compact font-semibold">{frame.courtLine}</p>
        <p className="text-body-compact text-muted-foreground">{frame.subLine}</p>
      </div>
      <Separator className="mt-6 bg-hairline" />
      {attendance ? <div className="pt-6">{attendance}</div> : null}
    </div>
  );
}

function PaperFoot({
  frame,
  status = "orderEditor_notSigned",
  nextHearing,
}: {
  frame: OrderPaperFrame;
  status?: string;
  nextHearing?: React.ReactNode;
}) {
  const t = useTranslations();
  return (
    <div className={cn("flex flex-col gap-6 pt-4 pb-8 md:pb-12", PAGE_X)}>
      {nextHearing ? (
        <div className="flex flex-col gap-6">
          <Separator className="bg-hairline" />
          {nextHearing}
        </div>
      ) : null}
      <p className="text-right text-body-compact">
        {frame.signatory}
        <br />
        <span className="text-muted-foreground">{translateText(t, status)}</span>
      </p>
    </div>
  );
}

/** Lines the order prints from what was entered — "Present: …", "Next hearing: …". */
export function PaperRecital({
  lines,
  label,
  empty,
}: {
  lines: OrderRecitalLine[];
  label: string;
  /** What the page says when nothing has been entered. */
  empty: string;
}) {
  return (
    <div aria-label={label} role="group" className="flex flex-col gap-1">
      {lines.length > 0 ? (
        lines.map((line) => (
          <p key={line.label} className="text-body">
            <span className="font-semibold">{line.label}:</span> {line.value}
          </p>
        ))
      ) : (
        <p className="text-body text-muted-foreground">{empty}</p>
      )}
    </div>
  );
}

/**
 * The read-only parts for a draft: attendance and the next hearing, both only where
 * there was a hearing's roll. An order outside a hearing — on an application, say — sets
 * no next hearing (owner, 2026-10-22).
 */
export function orderPaperRecitals(draft: OrderDraft, appearances?: Appearance[]): OrderPaperParts {
  return {
    attendance: appearances ? (
      <PaperRecital
        label="Attendance"
        lines={attendanceRecital(appearances, draft.marks)}
        empty="Attendance not marked."
      />
    ) : undefined,
    nextHearing: appearances ? (
      <PaperRecital
        label="Next hearing"
        lines={nextListingRecital(draft)}
        empty="Next hearing not set."
      />
    ) : undefined,
  };
}

/** The paper's frame: a lifted card at a document's width. */
const PAPER = cn(
  PANEL_CLASS,
  "mx-auto w-full max-w-4xl rounded-xl border bg-card text-card-foreground",
);

/**
 * The writing card (order screen v6, owner 2026-11-23): Write / Preview at the toolbar's
 * left edge, the formatting tools with Shortcuts grouped at its right, the order's text in one column
 * that scrolls on its own, and the next hearing pinned under it. The page is the order as
 * it prints, framed in the editor itself (design review 2026-12-10, 1.5 and c3): the
 * court's heading as one compact muted line above attendance, scrolling with the page, and
 * the signature block at the card's foot, under the next hearing. Neither is typed into.
 *
 * Write / Preview is the bulk-filing text box's mode switch (owner, 2026-11-12): Preview
 * shows the whole order as it prints, in place of the editor, without leaving the card.
 */
export function OrderPaperEditor({
  frame,
  status,
  preview,
  value,
  onChange,
  revision,
  suggestion,
  parts,
  toolbarEnd,
  mode,
  onModeChange,
  textRefusal = 0,
}: {
  /** Write or Preview — the screen's, so a refused send can bring Write back. */
  mode: "write" | "preview";
  onModeChange: (mode: "write" | "preview") => void;
  /** Send for signing refused on an empty text (`useRefusal`); 0 when not. */
  textRefusal?: number;
  frame: OrderPaperFrame;
  /** What the signature block says ("Not signed"). */
  status: string;
  /** The order as it prints, for Preview. */
  preview: React.ReactNode;
  parts?: OrderPaperParts;
  value: RichTextValue;
  onChange: (value: RichTextValue) => void;
  /** Bumped when the text is replaced from outside, so the editor re-reads it. */
  revision?: number;
  /** The `/` shortcuts (`order-shortcuts.ts`). */
  suggestion?: RichTextSuggestion;
  /** Shortcuts, and the case file's way back when it is put away. */
  toolbarEnd?: React.ReactNode;
}) {
  const t = useTranslations();
  const blank = isBlankOrder(value);
  const cardRef = React.useRef<HTMLDivElement>(null);
  /* A refused send on an empty order lands in the text, after the editor has mounted. */
  React.useEffect(() => {
    if (textRefusal < 1) return;
    const frame = window.requestAnimationFrame(() =>
      cardRef.current?.querySelector<HTMLElement>("[role=textbox]")?.focus(),
    );
    return () => window.cancelAnimationFrame(frame);
  }, [textRefusal]);
  const modeTabs = (
    <TabsList aria-label={t("orderEditor_orderText")}>
      {/* Clicks set the mode themselves: the formatting toolbar cancels mousedown to keep
          the text's selection, and Radix tabs ignore a cancelled mousedown. */}
      <TabsTrigger value="write" className="px-2.5" onClick={() => onModeChange("write")}>
        {t("orderEditor_write")}
      </TabsTrigger>
      <TabsTrigger value="preview" className="px-2.5" onClick={() => onModeChange("preview")}>
        {t("orderEditor_preview")}
      </TabsTrigger>
    </TabsList>
  );
  return (
    /* The card is its own frame, and the next hearing sits outside the input group: the
       group dims itself whenever a control inside it is disabled, and Not listed again
       disables the date and purpose. */
    <div
      ref={cardRef}
      className={cn(
        PANEL_CLASS,
        "flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border border-hairline bg-card text-card-foreground lg:h-full",
      )}
    >
      <span id="order-paper-label" className="sr-only">
        {t("orderEditor_orderText")}
      </span>
      <Tabs
        value={mode}
        onValueChange={(next) => {
          if (next === "write" || next === "preview") onModeChange(next);
        }}
        className="min-h-0 flex-1 gap-0"
      >
        <TabsContent value="write" className="flex min-h-0 flex-col">
          <RichTextField
            key={revision}
            value={value}
            onChange={onChange}
            labelId="order-paper-label"
            suggestion={suggestion}
            tables
            /* Write / Preview at the left edge, the formatting tools grouped at the right
               (owner, 2026-12-16). */
            toolbarStart={modeTabs}
            toolbarEnd={
              /* Wraps onto its own line rather than running off a phone's edge. */
              <div className="flex flex-wrap items-center justify-end gap-2">{toolbarEnd}</div>
            }
            header={
              <div className="flex flex-col gap-6 px-4 pt-6 md:px-6 md:pt-8">
                <p className="text-body-compact text-muted-foreground">
                  {frame.courtLine} · {frame.subLine}
                </p>
                {parts?.attendance}
                {textRefusal > 0 ? (
                  <StatusFieldError attempt={textRefusal}>
                    {t("orderEditor_typeTheOrderBeforeSending")}
                  </StatusFieldError>
                ) : null}
              </div>
            }
            /* One document column, centred in the card, that the heading line, the roll,
               the text, the next hearing and the signature all share. */
            pageClassName="min-h-0 flex-1 gap-6 overflow-y-auto md:gap-8 [&>*]:mx-auto [&>*]:w-full [&>*]:max-w-4xl"
            className={cn(
              "min-h-0 flex-1 rounded-none border-0 bg-transparent shadow-none dark:bg-transparent",
              "[&_[role=toolbar]]:shrink-0 [&_[role=toolbar]]:px-2",
              /* The typed text on the column's margins, a paragraph's breath between lines. */
              "[&_[role=textbox]]:min-h-70 [&_[role=textbox]]:px-4 [&_[role=textbox]]:pt-0 [&_[role=textbox]]:pb-12 md:[&_[role=textbox]]:px-6 [&_[role=textbox]>*+*]:mt-4",
            )}
            /* An empty page says where the order goes (owner, 2026-10-16: "it's not obvious
               where they should click and start typing"), gone the moment anything is typed. */
            placeholder={blank ? t("orderEditor_clickHereAndTypeTheOrder") : undefined}
          />
        </TabsContent>
        <TabsContent value="preview" className="flex min-h-0 flex-col">
          <div className="flex min-h-12 shrink-0 items-center justify-start gap-1 border-b border-hairline px-2">
            {modeTabs}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto bg-surface-sunken p-4 md:p-6">
            <div className="mx-auto w-full max-w-3xl">{preview}</div>
          </div>
        </TabsContent>
      </Tabs>
      {mode === "write" ? (
        <>
          {parts?.nextHearing}
          {/* The signature block, as one quiet line under the next hearing: it is
              printed, never typed into, so it takes no more of the card than it needs. */}
          <div className="shrink-0 border-t border-hairline">
            <p className="mx-auto w-full max-w-4xl px-4 py-2.5 text-right text-body-compact md:px-6">
              {frame.signatory}
              <span className="text-muted-foreground"> · {translateText(t, status)}</span>
            </p>
          </div>
        </>
      ) : null}
    </div>
  );
}

/**
 * Nothing on the page yet. Read from the markup, not `text`: a table whose cells are
 * still empty has no text, but the page is not blank, and the placeholder must not
 * draw over its grid.
 */
function isBlankOrder(value: RichTextValue): boolean {
  if (/<(table|li|hr|img)[\s>]/i.test(value.html)) return false;
  return (
    value.html
      .replace(/<[^>]*>/g, "")
      .replace(/&nbsp;/g, " ")
      .trim() === ""
  );
}

/** The same page, read only — once drafting is finished, and beside the workflow. */
export function OrderPaperView({
  frame,
  value,
  status,
  parts,
  sheet = false,
  className,
}: {
  frame: OrderPaperFrame;
  parts?: OrderPaperParts;
  value: RichTextValue;
  status?: string;
  /**
   * Drawn as a sheet in the document viewer (`OrderDocument`): flat paper in the paper's
   * own ink, which stays light in both themes, so its muted lines and rules take the
   * paper's tokens rather than the page's.
   */
  sheet?: boolean;
  className?: string;
}) {
  const t = useTranslations();
  return (
    <article
      aria-label={t("orderEditor_orderText")}
      className={cn(
        sheet
          ? "rounded-md bg-paper text-paper-foreground [&_.text-muted-foreground]:text-paper-muted-foreground [&_[data-slot=separator]]:bg-paper-border"
          : PAPER,
        className,
      )}
    >
      <PaperHead frame={frame} attendance={parts?.attendance} />
      {value.text.trim() ? (
        <RichTextValueView value={value} className={cn("py-6 text-body [&>*+*]:mt-4", PAGE_X)} />
      ) : (
        <p className={cn("py-6 text-body text-muted-foreground", PAGE_X)}>
          {t("orderEditor_nothingHasBeenTypedInThis")}
        </p>
      )}
      <PaperFoot frame={frame} status={status} nextHearing={parts?.nextHearing} />
    </article>
  );
}

/**
 * The order read as every other document is read: in the linked-documents viewer, taken
 * as it is (design review 2026-12-10, 1.9 and 1.10) — one frame, the viewer's own tools,
 * and the order as a flat sheet whose signature block says it is not signed. Nothing of
 * the order's own is added to the viewer: here the order is only read; it is edited in
 * the Order view.
 */
export function OrderDocument({
  frame,
  value,
  status,
  draft,
  appearances,
  title,
  expand,
  className,
}: {
  frame: OrderPaperFrame;
  value: RichTextValue;
  /** What the signature block says ("Not signed"). */
  status: string;
  draft: OrderDraft;
  appearances?: Appearance[];
  /** What the order is called, on the viewer's header. */
  title: string;
  /** The viewer's Expand, where the screen can give it the room beside it. */
  expand?: { expanded: boolean; onToggle: () => void };
  className?: string;
}) {
  const t = useTranslations();
  const documents: ViewerDocument[] = [
    {
      id: "order",
      name: title,
      kindLabel: t("orderEditor_draftOrder"),
      content: (
        <OrderPaperView
          sheet
          frame={frame}
          value={value}
          status={status}
          parts={orderPaperRecitals(draft, appearances)}
        />
      ),
      onDownload: () =>
        saveText(
          [
            frame.courtLine,
            frame.subLine,
            ...(appearances ? attendanceRecital(appearances, draft.marks) : []).map(
              (line) => `${line.label}: ${line.value}`,
            ),
            title,
            value.text.trim(),
            ...(appearances ? nextListingRecital(draft) : []).map(
              (line) => `${line.label}: ${line.value}`,
            ),
            `${frame.signatory}\n${status}`,
          ]
            .filter((line) => line.length > 0)
            .join("\n\n"),
          title,
        ),
    },
  ];
  /* `mainNamed`: no header card over the sheet. The order's name is the panel's Title
     beside it, and a raised header over a raised sheet in a framed well stacked three
     surfaces where one reads (design review pass, 14 Dec 2026). */
  return (
    <LinkedDocumentViewer documents={documents} expand={expand} className={className} mainNamed />
  );
}

/* ─────────────────────────────── the progress ──────────────────────────────── */

/** What the signature block says under the signatory. */
export function paperStatus(stage: PendingOrderStage): string {
  if (stage === "drafting") return "Not signed";
  if (stage === "awaiting-signature") return "Sent for signing";
  return "Signed";
}

/**
 * Where an order stands, the same for every seat (owner, 2026-10-14: "transparency
 * between both users as to whether the order is signed and whether the workflows are
 * triggered"): its signature, then its workflows.
 */
export function OrderProgress({
  stage,
  workflowComplete,
}: {
  stage: PendingOrderStage;
  workflowComplete: boolean;
}) {
  const t = useTranslations();
  const signed = stage === "workflow-to-fill" || stage === "triggered";
  const triggered = stage === "triggered";
  return (
    <ul
      aria-label={t("orderEditor_whereThisOrderStands")}
      className="flex flex-wrap items-center gap-x-6 gap-y-1 text-body-compact"
    >
      <li className="inline-flex items-center gap-2">
        <span className="text-muted-foreground">{t("orderEditor_signature")}</span>
        <Badge variant={signed ? "success" : "warning"}>
          {signed
            ? t("orderEditor_signed")
            : stage === "drafting"
              ? t("orderEditor_notSent")
              : t("orderEditor_awaiting")}
        </Badge>
      </li>
      <li className="inline-flex items-center gap-2">
        <span className="text-muted-foreground">{t("orderEditor_orderData")}</span>
        <Badge variant={triggered ? "success" : workflowComplete ? "info" : "secondary"}>
          {triggered
            ? t("orderEditor_triggered")
            : workflowComplete
              ? t("orderEditor_complete")
              : t("orderEditor_toFill")}
        </Badge>
      </li>
    </ul>
  );
}

/* ─────────────────────────────── the workflow ──────────────────────────────── */

/**
 * Attendance and the next hearing as fields on the order's page (`OrderPaperParts`).
 * They write to the draft's record, which the page prints once the order is sent.
 */
export function orderPaperFields({
  draft,
  setDraft,
  today,
  appearances,
  onChange,
  disabled = false,
  nextRefusal = 0,
  attendanceRefusal = 0,
}: {
  /** Send for signing refused while attendance is incomplete (`useRefusal`). */
  attendanceRefusal?: number;
  draft: OrderDraft;
  setDraft: (update: (current: OrderDraft) => OrderDraft) => void;
  today: string;
  /** A hearing's roll; absent outside a hearing. */
  appearances?: Appearance[];
  /** After any change — the order's content moved. */
  onChange?: () => void;
  disabled?: boolean;
  /** Send for signing refused while the next hearing is unsettled (`useRefusal`). */
  nextRefusal?: number;
}): OrderPaperParts {
  function update(change: (current: OrderDraft) => OrderDraft) {
    setDraft(change);
    onChange?.();
  }
  return {
    attendance: appearances ? (
      <AttendanceSection
        attendance={{
          appearances,
          marks: draft.marks,
          onMark: (id, mark) =>
            update((current) => ({
              ...current,
              marks: { ...current.marks, [id]: mark },
            })),
          onMarkAllPresent: () =>
            update((current) => ({
              ...current,
              marks: Object.fromEntries(
                appearances.map((appearance) => [
                  appearance.id,
                  current.marks[appearance.id] ?? "present",
                ]),
              ),
            })),
        }}
        disabled={disabled}
        attempt={attendanceRefusal}
      />
    ) : undefined,
    /* Only in a hearing (owner, 2026-10-22). */
    nextHearing: appearances ? (
      <NextHearingStrip
        nextHearing={{
          next: draft.next,
          purpose: draft.nextPurpose,
          date: draft.nextDate,
          onChange: (change) =>
            update((current) => ({
              ...current,
              next: change.next ?? current.next,
              nextPurpose: change.purpose !== undefined ? change.purpose : current.nextPurpose,
              nextDate: change.date !== undefined ? change.date : current.nextDate,
            })),
        }}
        today={today}
        disabled={disabled}
        invalid={nextRefusal > 0}
        attempt={nextRefusal}
      />
    ) : undefined,
  };
}

/**
 * The order data — its items and what was decided on the applications. They write to the
 * draft's record, never into the order's words: the text is the steno's alone.
 */
export function OrderWorkflowFields({
  draft,
  setDraft,
  today,
  applications,
  onOpenApplication,
  context,
  purpose,
  inHearing,
  fixedIds = [],
  disabled = false,
  orderText = "",
  titleLocked = false,
  applicationItem,
  orderKey,
  refusal,
  applicationRefusal = 0,
}: {
  /** Send for signing refused over the Application item's gaps: its questions open. */
  applicationRefusal?: number;
  /** The order's draft key, which its type defaults from (`order-type.ts`). */
  orderKey: string;
  /**
   * Send for signing refused over an item's mandatory gaps: that item opens in place and
   * says so (owner, 2026-11-27). A new `attempt` re-opens it if it was folded.
   */
  refusal?: { id: string; attempt: number };
  /** An order on an application: its Application item, first among the items. */
  applicationItem?: ApplicationOutcomeSubject;
  /** The order's typed text, which the A-Diary text starts from when unticked. */
  orderText?: string;
  /** Triggered: the title is fixed (`TIT-05`). */
  titleLocked?: boolean;
  draft: OrderDraft;
  setDraft: (update: (current: OrderDraft) => OrderDraft) => void;
  today: string;
  applications?: ComposerApplication[];
  onOpenApplication?: (id: string) => void;
  /** The matter the catalogue's items are filled against. */
  context: ComposerContext;
  /** The hearing's purpose, for the items likely at it. */
  purpose?: string;
  inHearing: boolean;
  /** Items the act that opened the order loaded and that cannot be removed. */
  fixedIds?: readonly string[];
  disabled?: boolean;
}) {
  const t = useTranslations();
  /* One item open at a time, as the panel's own step (design review 2026-12-10, c9). */
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [seenAttempt, setSeenAttempt] = React.useState(refusal?.attempt ?? 0);
  if (refusal && refusal.attempt !== seenAttempt) {
    setSeenAttempt(refusal.attempt);
    setOpenId(refusal.id);
  }
  const items = draft.blocks.filter((block): block is ItemBlock => block.kind === "item");
  const [outcomeOpen, setOutcomeOpen] = React.useState(false);
  const [seenApplicationRefusal, setSeenApplicationRefusal] = React.useState(applicationRefusal);
  if (applicationRefusal !== seenApplicationRefusal) {
    setSeenApplicationRefusal(applicationRefusal);
    if (applicationRefusal > 0) setOutcomeOpen(true);
  }
  const outcome = applicationItem
    ? withOnboarded(
        draft.applicationOutcome ?? initialApplicationOutcome(),
        applicationItem.onboarded,
      )
    : null;

  function reasonFor(template: OrderTemplate): string | null {
    const numbering = numberingReason(template.id, context.numbering);
    if (numbering) return t(numbering);
    return (
      unavailableReason(template, {
        hearingOngoing: inHearing,
        hearingScheduled: Boolean(context.scheduledHearing),
      }) ??
      catalogueConflict(
        template.id,
        items.map((block) => ({
          type: block.type,
          applicationId: block.applicationId,
        })),
      )
    );
  }

  /* Items are the order's workflow, as the catalogue defines them: each carries its own
     fields and what it sets moving once the order is signed. In E they are recorded here
     and never written into the text — the words are the steno's (owner, 2026-10-14). A
     chosen item goes straight in and opens in place, so its answers reach the draft — and
     the order beside it — as they are given (owner, 2026-11-27). */
  function choose(type: OrderTemplateId) {
    const block = createItemBlock(type, context);
    setDraft((current) => ({ ...current, blocks: [...current.blocks, block] }));
    const asks = orderTemplate(type).fields.some((field) => !field.derived);
    setOpenId(asks ? block.id : null);
  }

  function change(block: ItemBlock) {
    setDraft((current) => ({
      ...current,
      blocks: current.blocks.map((entry) => (entry.id === block.id ? block : entry)),
    }));
  }

  const aDiarySame = draft.aDiarySame !== false;
  /* The companion text, under the state's own name — none on an order of the state's
     alternative type, whose order text is the entry, nor where the state has none. */
  const { profile } = useCourt();
  const rules = profile.orderTypes;
  const type = orderTypeOf(draft, orderKey, rules);
  const companion = companionLabel(type, rules);

  const open = items.find((block) => block.id === openId && !disabled);
  const openTemplate = open ? orderTemplate(open.type) : null;

  return (
    /* One panel for the whole order data (design review 2026-12-10, 1.2, 1.13, c11):
       plain section labels that hold at its top as it scrolls, 24px between sections,
       no inner header bands. An item's fields take the panel over as their own step. */
    <Card variant="raised" className="min-h-0 min-w-0 gap-0 overflow-hidden p-0 lg:h-full">
      {open && openTemplate ? (
        <OrderItemForm
          key={open.id}
          label={openTemplate.label}
          block={open}
          gaps={missingMandatory(open, context).map((gap) => gap.key)}
          context={context}
          today={today}
          attempt={refusal?.id === open.id ? refusal.attempt : 0}
          removable={!fixedIds.includes(open.id)}
          onChange={change}
          onRemove={() => {
            setDraft((current) => ({
              ...current,
              blocks: current.blocks.filter((entry) => entry.id !== open.id),
            }));
            setOpenId(null);
          }}
          onDone={() => {
            setOpenId(null);
            /* Back on the list, on the row the form came from. */
            window.requestAnimationFrame(() =>
              window.document
                .querySelector<HTMLElement>(`#order-item-${CSS.escape(open.id)} button`)
                ?.focus(),
            );
          }}
        />
      ) : (
        <div className="flex min-h-0 min-w-0 flex-col gap-6 px-4 pb-6 md:px-6 lg:overflow-y-auto">
          <ItemsSection
            items={items}
            context={context}
            purpose={purpose}
            fixedIds={fixedIds}
            disabled={disabled}
            reasonFor={reasonFor}
            onChoose={choose}
            onEdit={(block) => setOpenId(block.id)}
            pinned={
              applicationItem && outcome
                ? {
                    label: `Application · ${applicationItem.label}`,
                    gaps: applicationOutcomeGaps(outcome, Boolean(applicationItem.workflow)).length,
                    onEdit: () => setOutcomeOpen(true),
                  }
                : undefined
            }
            onRemove={(block) =>
              setDraft((current) => ({
                ...current,
                blocks: current.blocks.filter((entry) => entry.id !== block.id),
              }))
            }
          />

          {/* Pending applications, under the items (owner, 2026-10-14). */}
          {applications && applications.length > 0 ? (
            <ApplicationsSection
              applications={{
                list: applications,
                onDecide: (id, decision) => decideOnly(setDraft, id, decision),
                onOpen: (id) => onOpenApplication?.(id),
              }}
              disabled={disabled}
              sticky
            />
          ) : null}

          {/* The companion text (§6, `PUB-04`): the order text by default, or its own.
              Kerala's A-Diary text, Gujarat's Roznama, P&H's Summary; none on a Roznama
              order. The checkbox says what ticking it does, so no line under it does. */}
          {companion ? (
            <section
              aria-labelledby="order-companion-heading"
              className="flex min-w-0 flex-col gap-3"
            >
              <OrderDataLabel id="order-companion-heading">{companion}</OrderDataLabel>
              <div className="flex items-start gap-3">
                <Checkbox
                  id="order-adiary-same"
                  checked={aDiarySame}
                  disabled={disabled}
                  onCheckedChange={(checked) =>
                    setDraft((current) => ({
                      ...current,
                      aDiarySame: checked === true,
                      /* Unticked for the first time: start from the order's own words. */
                      aDiaryText:
                        checked === true ? current.aDiaryText : (current.aDiaryText ?? orderText),
                    }))
                  }
                />
                <Label htmlFor="order-adiary-same" className="text-body-compact font-normal">
                  {t("orderEditor_useTheOrderTextAsTheCompanion", { companion })}
                </Label>
              </div>
              {aDiarySame ? null : (
                <Textarea
                  aria-label={companion}
                  value={draft.aDiaryText ?? ""}
                  disabled={disabled}
                  rows={5}
                  onChange={(event) => {
                    const aDiaryText = event.target.value;
                    setDraft((current) => ({ ...current, aDiaryText }));
                  }}
                />
              )}
            </section>
          ) : null}

          {/* The order's title, last (`TIT-01`, `TIT-02`; owner, 2026-11-27): it mostly
              carries forward what the items above it say. Editable until triggered. */}
          <OrderTitleSection
            title={draft.title ?? ""}
            suggestion={derivedOrderTitle(draft)}
            fromItems={items.length > 0}
            locked={titleLocked}
            onChange={(title) => setDraft((current) => ({ ...current, title }))}
            onReset={() => setDraft((current) => ({ ...current, title: undefined }))}
          />
        </div>
      )}

      {applicationItem && outcome ? (
        <ApplicationOutcomeDialog
          open={outcomeOpen}
          subject={applicationItem}
          outcome={outcome}
          today={today}
          onOpenChange={setOutcomeOpen}
          onSave={(answers) => {
            setDraft((current) => ({
              ...current,
              applicationOutcome: answers,
            }));
            setOutcomeOpen(false);
          }}
        />
      ) : null}
    </Card>
  );
}

/**
 * The order's title. Empty, it goes by its items, and the field says so in its
 * placeholder ("Follows the order items: …"); Enter, → or Use takes that title in to edit
 * from, and typing writes another. Tab only moves on (design review 2026-12-10, 1.15,
 * c12, c13).
 */
function OrderTitleSection({
  title,
  suggestion,
  locked,
  onChange,
  onReset,
  fromItems,
}: {
  title: string;
  suggestion: string;
  /** The suggestion comes from items; with none, it is only the default name, "Order". */
  fromItems: boolean;
  locked: boolean;
  onChange: (title: string) => void;
  onReset: () => void;
}) {
  const t = useTranslations();
  const offered = !locked && title.length === 0 && fromItems;
  return (
    <section aria-labelledby="order-title-heading" className="flex min-w-0 flex-col gap-3">
      <OrderDataLabel
        id="order-title-heading"
        aside={
          title.trim() && !locked ? (
            <Button type="button" variant="ghost" className="-mr-3" onClick={onReset}>
              {t("orderEditor_useTheItemsTitle")}
            </Button>
          ) : null
        }
      >
        <label htmlFor="order-title">{t("orderEditor_title")}</label>
      </OrderDataLabel>
      {/* In a `Field`: outside one the DS input drops its id, and the label with it. */}
      <Field>
        <InputGroup>
          <InputGroupInput
            id="order-title"
            value={title}
            placeholder={
              fromItems ? t("orderEditor_followsTheOrderItems", { title: suggestion }) : suggestion
            }
            disabled={locked}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={(event) => {
              if (!offered) return;
              if (event.key !== "Enter" && event.key !== "ArrowRight") return;
              event.preventDefault();
              onChange(suggestion);
            }}
          />
          {offered ? (
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                size="sm"
                aria-label={t("orderEditor_useTitle", { title: suggestion })}
                onClick={() => onChange(suggestion)}
              >
                {t("orderEditor_use")}
              </InputGroupButton>
            </InputGroupAddon>
          ) : null}
        </InputGroup>
      </Field>
    </section>
  );
}

/**
 * The order's type — Normal or the state's other (Roznama, Zimni), `OTY-01` — in the
 * footer, beside Send for signing (order screen v6, owner 2026-11-23). It is a property of
 * the order, so it reads "Type", and it is the compact control: the header's switch
 * changes the workspace, this one a field, and the two must not look equal (design review
 * 2026-12-10, 1.3 and c1). Shown only where the state has a choice. It opens as the way in
 * set it (`defaultOrderType`, `OTY-03`) and can be changed until the order is sent. Going
 * to the other type with documents linked asks first: it carries no links (`OTY-07`).
 */
function OrderTypeControl({
  type,
  rules,
  onChange,
}: {
  type: OrderType;
  rules: OrderTypeRules;
  onChange: (type: OrderType) => void;
}) {
  const t = useTranslations();
  if (!rules.alternative) return null;
  return (
    <div className="flex items-center gap-2">
      <span id="order-type-label" className="text-body-compact text-muted-foreground">
        {t("orderEditor_type")}
      </span>
      <SegmentedControl
        type="single"
        size="compact"
        value={type}
        aria-labelledby="order-type-label"
        onValueChange={(next) => {
          if (next === "regular" || next === "alternative") onChange(next);
        }}
      >
        <SegmentedControlItem value="regular">
          {orderTypeLabel("regular", rules)}
        </SegmentedControlItem>
        <SegmentedControlItem value="alternative">
          {orderTypeLabel("alternative", rules)}
        </SegmentedControlItem>
      </SegmentedControl>
    </div>
  );
}

/** An application already onboarded answers Onboard yes, whatever was stored. */
export function withOnboarded(outcome: ApplicationOutcome, onboarded: boolean): ApplicationOutcome {
  return onboarded ? { ...outcome, onboard: "yes" } : outcome;
}

/** Record an application's decision — the record only; E's words are the steno's. */
export function decideOnly(
  setDraft: (update: (current: OrderDraft) => OrderDraft) => void,
  id: string,
  decision: ListingApplicationDecision | null,
) {
  setDraft((current) => ({
    ...current,
    applications: { ...current.applications, [id]: decision ?? undefined },
  }));
}

/* ─────────────────────────────── the composer ──────────────────────────────── */

type EditorView = "order" | "workflow" | "evidence";

/**
 * The order screen (order screen v6, owner 2026-11-23). The head band carries the cause
 * title, its facts, the switch between the Order, its Order data and Record statements,
 * and the way on. Below it the work fills the window: in Order, the writing card and the
 * case file beside it, each scrolling on its own; in Order data, the order as it prints
 * beside its title, items, applications and companion text. The foot band never moves:
 * Discard on the left; Type, Saved and Send for signing on the right.
 *
 * Drafting ends with **Send for signing**: the order goes to the magistrate in Pending
 * orders (`pending-orders.ts`). Its order data can be filled here at any time, and is
 * triggered from Pending orders once the order is signed.
 */
export function OrderEditorComposer({
  queue,
  caseType,
  heading,
  facts,
  navAction,
  frame,
  today,
  draft,
  setDraft,
  appearances,
  applications,
  onOpenApplication,
  applicationDialog,
  historyContent,
  dataFlagsContent,
  context,
  purpose,
  fixedIds,
  applicationItem,
  evidence,
  startOnData = false,
}: {
  /** Open on the order data: what the way in put there is the first thing to see. */
  startOnData?: boolean;
  /** An order on an application: its Application item in the order data. */
  applicationItem?: ApplicationOutcomeSubject;
  /** The matter, for the catalogue's items in the workflow. */
  context: ComposerContext;
  purpose?: string;
  fixedIds?: readonly string[];
  /** What the steno's queue lists this order as, less where it is typed. */
  queue: Omit<PendingOrderMeta, "orderHref">;
  /** The case's type, which its case file's papers are named for. */
  caseType?: CaseTypeCode;
  heading: string;
  facts: ComposerFact[];
  navAction: React.ReactNode;
  frame: OrderPaperFrame;
  today: string;
  draft: OrderDraft;
  setDraft: (update: (current: OrderDraft) => OrderDraft) => void;
  appearances?: Appearance[];
  applications?: ComposerApplication[];
  onOpenApplication?: (id: string) => void;
  applicationDialog?: (
    decide: (id: string, decision: ListingApplicationDecision | null) => void,
  ) => React.ReactNode;
  /** The Case history tab (ORD-15) — the case's history with its orders. */
  historyContent?: React.ReactNode;
  /** The Data flags tab (ORD-15) — the listing's attendance history. */
  dataFlagsContent?: React.ReactNode;
  /** Only on a hearing: what the Recorded statements view records against. */
  evidence?: EvidenceContext;
}) {
  const t = useTranslations();
  const [panelOpen, setPanelOpen] = React.useState(true);
  /* Below 1280 the case file is an overlay drawer, so the order keeps the width (design
     review 2026-12-10, c16); the same toggle opens and closes it. */
  const wide = useIsWide();
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const panelInline = wide && panelOpen;
  const [view, setView] = React.useState<EditorView>(startOnData ? "workflow" : "order");
  /* The saved draft arrives only after the page's first render on a reload, so the answer can
     turn yes then: it is taken once, and the reader's own choice of view stands after. */
  const [startTaken, setStartTaken] = React.useState(startOnData);
  if (startOnData && !startTaken) {
    setStartTaken(true);
    setView("workflow");
  }
  /* The viewer's Expand in Order data: the order takes the panel's room too. */
  const [documentExpanded, setDocumentExpanded] = React.useState(false);
  const [askOpen, setAskOpen] = React.useState(false);
  const [askDiscard, setAskDiscard] = React.useState(false);
  const [askDropLinks, setAskDropLinks] = React.useState(false);
  const [sentOpen, setSentOpen] = React.useState(false);
  const router = useRouter();
  const [shortcutsOpen, setShortcutsOpen] = React.useState(false);
  /* Bumped when Insert in Shortcuts changes the text, so the page re-reads it. */
  const [revision, setRevision] = React.useState(0);
  const filedType = useCaseType({ caseType });
  const shortcuts = useShortcutSuggestion(filedType);
  const pending = usePendingOrders();
  const signing = useOrderSigning();
  const { profile } = useCourt();
  const rules = profile.orderTypes;
  const entry = pending[queue.key];
  const stage = entry ? pendingOrderStage(entry, signing) : "drafting";
  const finished = stage !== "drafting";
  const body: RichTextValue = draft.body ?? { html: "", text: "" };
  const empty = body.text.trim().length === 0;
  const { key, heading: queueHeading, caseNumber, origin } = queue;
  const title = orderTitle(draft);
  const type = orderTypeOf(draft, queue.key, rules);
  /* A Roznama carries no links (`OTY-06`): no Link in the case file, none in the text. */
  const carriesLinks = type === "regular";
  /* Where the drafter goes once this one is sent: the next order still in Drafting. */
  const nextDraft = nextDraftOrder(pending, signing, queue.key);
  /* What at this hearing its person has not signed yet, on the switch. */
  const recorded = useHearingEvidence(evidence?.hearingId ?? "");
  const unsigned = unsignedCount(recorded);

  /* What holds up Send for signing (owner, 2026-11-27): an item's mandatory details, the
     application's outcome, and — on a hearing's order — the next hearing, until it has a
     date and purpose or is not listed again. Pressing Send with one left is refused in
     place: the screen goes to it, rings it and says what is left; a repeat shakes it. */
  const refusal = useRefusal();
  const gapItem = draft.blocks.find(
    (block): block is ItemBlock =>
      block.kind === "item" && missingMandatory(block, context).length > 0,
  );
  const applicationGaps =
    applicationItem !== undefined &&
    applicationOutcomeGaps(
      withOnboarded(
        draft.applicationOutcome ?? initialApplicationOutcome(),
        applicationItem.onboarded,
      ),
      Boolean(applicationItem.workflow),
    ).length > 0;
  const [refusedOn, setRefusedOn] = React.useState<OrderSendGap | "items" | null>(null);
  /* What the PRD holds Send for signing on, in page order (`SND-02`, `SND-03`, `ATT-04`). */
  const sendGaps = orderSendGaps(draft, appearances);
  /* Still the gap that was refused: its mark stays until it is filled. */
  const refusedGap =
    refusedOn !== null && refusedOn !== "items" && sendGaps.includes(refusedOn) ? refusedOn : null;
  const [mode, setMode] = React.useState<"write" | "preview">("write");

  /** Brings a gap's field into view and focus — the readiness line's jumps. */
  function jumpTo(gap: OrderSendGap) {
    setView("order");
    setMode("write");
    window.requestAnimationFrame(() => {
      const target =
        gap === "attendance"
          ? window.document.querySelector<HTMLElement>("#order-attendance [role=radio]")
          : gap === "text"
            ? window.document.querySelector<HTMLElement>("#order-view-panel [role=textbox]")
            : window.document.querySelector<HTMLElement>(
                "#order-next-hearing :is(button, input):not([disabled])",
              );
      target?.scrollIntoView({ block: "center" });
      target?.focus();
    });
  }
  const preview = (
    <OrderPaperView
      frame={frame}
      value={body}
      status={paperStatus(stage)}
      parts={orderPaperRecitals(draft, appearances)}
    />
  );

  /* Once there are words, the order is in Pending orders — every order, a hearing's or
     not (owner, 2026-10-14). One that asks for an exhibit or witness number is there from
     that item, since it holds the document or person from every other order. */
  const numbers = draft.blocks.some(
    (block) => block.kind === "item" && isNumberingItem(block.type),
  );
  React.useEffect(() => {
    if (empty && !numbers) return;
    noteOrderDraft({
      key,
      heading: queueHeading,
      caseNumber,
      origin,
      title,
      orderHref: window.location.pathname + window.location.search,
    });
  }, [empty, numbers, key, queueHeading, caseNumber, origin, title]);

  function finish() {
    sendOrderForSigning({
      ...queue,
      title,
      orderHref: window.location.pathname + window.location.search,
    });
    markOrderReady(queue.key);
    setSentOpen(true);
  }

  /* Linked by the items on them (evidence-marking `EVM-16`). */
  const heldDocuments = numberedDocuments(draft.blocks);
  const exhibits = context.numbering?.numbering?.exhibits;
  const exhibitFor = React.useCallback((id: string) => exhibits?.[id], [exhibits]);

  function setType(next: OrderType) {
    if (next === "alternative" && draft.links.length > 0) {
      setAskDropLinks(true);
      return;
    }
    setDraft((current) => ({ ...current, orderType: next }));
  }

  /* The switch changes the whole workspace, so it is a tab list and the work area its
     panel (design review 2026-12-10, c1); it keeps the segmented look. */
  const viewTab = (value: EditorView) => ({
    id: `order-view-${value}`,
    role: "tab",
    "aria-selected": view === value,
    "aria-checked": undefined,
    "aria-controls": "order-view-panel",
  });
  const viewSwitch = (
    <SegmentedControl
      type="single"
      role="tablist"
      value={view}
      onValueChange={(next) => {
        if (next === "order" || next === "workflow") setView(next);
        else if (next === "evidence" && evidence) {
          /* Nothing recorded yet: open on a new statement, not an empty state. */
          if (recorded.length === 0) startEvidenceRecord(evidence);
          setView(next);
        }
      }}
      aria-label={t("orderEditor_whatToWorkOn")}
    >
      <SegmentedControlItem value="order" {...viewTab("order")}>
        {t("orderEditor_order")}
      </SegmentedControlItem>
      <SegmentedControlItem value="workflow" {...viewTab("workflow")}>
        {t("orderEditor_orderData")}
      </SegmentedControlItem>
      {/* What was taken at this hearing is the third thing worked on here (owner,
          2026-10-28; rename 2026-10-29). Only a hearing's order has one. */}
      {evidence ? (
        <SegmentedControlItem value="evidence" {...viewTab("evidence")}>
          {t("orderEditor_recordStatements")}
          {unsigned > 0 ? (
            <Badge variant="warning" className="ml-1.5 tabular-nums">
              {unsigned}
              <span className="sr-only"> {t("orderEditor_notSignedLowercase")}</span>
            </Badge>
          ) : null}
        </SegmentedControlItem>
      ) : null}
    </SegmentedControl>
  );

  /* The case file's way back, where the panel was put away from its own tab row. */
  const reopen = panelInline ? null : (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-controls="order-case-file"
      aria-expanded={wide ? false : drawerOpen}
      onClick={() => (wide ? setPanelOpen(true) : setDrawerOpen(true))}
    >
      <PanelRightOpenIcon data-icon="inline-start" aria-hidden />
      {t("orderCasePanel_caseFile")}
    </Button>
  );

  /** The case file beside the order: inline from 1280, a drawer below it. */
  const casePanel = (className: string, onCollapse: () => void) => (
    <OrderCasePanel
      className={className}
      /* An order screen knows its case only by number until its listing carries the
         case's id; the sandbox finds a case by either. */
      caseId={queue.caseNumber}
      caseType={caseType}
      links={draft.links}
      held={heldDocuments}
      exhibitFor={exhibitFor}
      onLinksChange={(links) => setDraft((current) => ({ ...current, links }))}
      disabled={finished}
      linksOff={!carriesLinks}
      linksOffNote={t("orderEditor_typeCantLinkDocuments", {
        type: orderTypeLabel("alternative", rules),
      })}
      historyContent={historyContent}
      dataFlagsContent={dataFlagsContent}
      onCollapse={onCollapse}
    />
  );

  return (
    <div
      className="flex min-h-0 min-w-0 flex-1 flex-col lg:h-(--order-fill) lg:flex-none lg:overflow-hidden"
      style={{ "--order-fill": "calc(100svh - 3.5rem)" } as React.CSSProperties}
    >
      <OrderEditorHeader
        heading={heading}
        facts={facts}
        actions={viewSwitch}
        navAction={navAction}
      />

      <div
        id="order-view-panel"
        role="tabpanel"
        aria-labelledby={`order-view-${view}`}
        className="flex min-h-0 min-w-0 flex-1 flex-col bg-muted p-4 md:p-6 lg:px-8 dark:bg-background"
      >
        {view === "workflow" ? (
          /* Order data: the order as it prints on the left to read, the data on the
             right, each scrolling on its own. */
          <div
            className={cn(
              "grid min-h-0 min-w-0 flex-1 gap-6 lg:grid-rows-[minmax(0,1fr)]",
              !documentExpanded &&
                "lg:grid-cols-[minmax(0,1fr)_minmax(0,32rem)] 2xl:grid-cols-[minmax(0,1fr)_minmax(0,35rem)]",
            )}
          >
            <OrderDocument
              frame={frame}
              value={body}
              status={paperStatus(stage)}
              draft={draft}
              appearances={appearances}
              title={title}
              expand={{
                expanded: documentExpanded,
                onToggle: () => setDocumentExpanded((v) => !v),
              }}
              className="h-[70svh] overflow-hidden rounded-xl border border-hairline lg:h-auto"
            />
            <div className={cn("flex min-h-0 min-w-0 flex-col", documentExpanded && "hidden")}>
              <OrderWorkflowFields
                draft={draft}
                setDraft={setDraft}
                today={today}
                applications={applications}
                onOpenApplication={onOpenApplication}
                context={context}
                purpose={purpose}
                inHearing={Boolean(appearances)}
                fixedIds={fixedIds}
                disabled={stage === "triggered" || Boolean(entry?.workflowComplete)}
                orderText={body.text}
                titleLocked={stage === "triggered"}
                applicationItem={applicationItem}
                orderKey={queue.key}
                refusal={
                  refusedOn === "items" && gapItem
                    ? { id: gapItem.id, attempt: refusal.attempt }
                    : undefined
                }
                applicationRefusal={
                  refusedOn === "items" && !gapItem && applicationGaps ? refusal.attempt : 0
                }
              />
            </div>
          </div>
        ) : (
          <div
            className={cn(
              "grid min-h-0 min-w-0 flex-1 gap-6 lg:grid-rows-[minmax(0,1fr)]",
              panelInline &&
                "grid-cols-[minmax(0,1fr)_27.5rem] 2xl:grid-cols-[minmax(0,1fr)_32rem]",
            )}
          >
            {view === "evidence" && evidence ? (
              <div className="flex min-h-0 min-w-0 flex-col gap-3 lg:overflow-y-auto">
                {reopen ? <div className="flex justify-end">{reopen}</div> : null}
                <EvidenceView context={evidence} caseType={filedType} />
              </div>
            ) : finished ? (
              <div className="flex min-h-0 min-w-0 flex-col gap-3 lg:overflow-y-auto">
                {reopen ? <div className="flex justify-end">{reopen}</div> : null}
                {preview}
              </div>
            ) : (
              <OrderPaperEditor
                mode={mode}
                onModeChange={setMode}
                textRefusal={refusedGap === "text" ? refusal.attempt : 0}
                frame={frame}
                status={paperStatus(stage)}
                preview={
                  <OrderPaperView
                    sheet
                    frame={frame}
                    value={body}
                    status={paperStatus(stage)}
                    parts={orderPaperRecitals(draft, appearances)}
                  />
                }
                parts={orderPaperFields({
                  draft,
                  setDraft,
                  today,
                  appearances,
                  onChange: () => noteOrderTextEdited(queue.key),
                  /* A refused send marks the first gap, and it stays marked until filled. */
                  nextRefusal: refusedGap === "next" ? refusal.attempt : 0,
                  attendanceRefusal: refusedGap === "attendance" ? refusal.attempt : 0,
                })}
                value={body}
                revision={revision}
                onChange={(value) => {
                  setDraft((current) => ({ ...current, body: value }));
                  /* Edited after its workflow was completed: the workflow goes back to
                     incomplete (owner, 2026-10-14). */
                  noteOrderTextEdited(queue.key);
                }}
                suggestion={shortcuts}
                toolbarEnd={
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setShortcutsOpen(true)}
                    >
                      <KeyboardIcon data-icon="inline-start" aria-hidden />
                      {t("orderEditor_shortcuts")}
                    </Button>
                    {reopen ? (
                      <>
                        <Separator orientation="vertical" className="h-5 bg-hairline" />
                        {reopen}
                      </>
                    ) : null}
                  </>
                }
              />
            )}

            {panelInline
              ? casePanel("min-h-80 lg:h-full lg:min-h-0", () => setPanelOpen(false))
              : null}
          </div>
        )}
      </div>

      <footer
        data-order-foot=""
        className="sticky bottom-0 z-30 shrink-0 border-t border-hairline bg-card px-4 py-3 md:px-8 md:py-4 lg:static"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          {/* Empty on a fresh draft: nothing is drawn then, or it takes a 40px row of its
              own at the head of the footer wherever the rest wraps under it. */}
          <div
            className={cn(
              "min-h-10 flex-wrap items-center gap-x-6 gap-y-2",
              finished || !empty || entry ? "flex" : "hidden",
            )}
          >
            {finished ? (
              <>
                <Button asChild variant="link" className="-ml-3">
                  <Link href={pendingOrderHref(queue.key)}>
                    {t("orderEditor_openInPendingOrders")}
                  </Link>
                </Button>
                {view === "evidence" ? null : (
                  <OrderProgress
                    stage={stage}
                    workflowComplete={Boolean(entry?.workflowComplete)}
                  />
                )}
              </>
            ) : !empty || entry ? (
              /* `DFT-06`: the order drafter may discard a draft; it issues nothing and
                 records nothing on the case. */
              <Button
                type="button"
                variant="destructive-ghost"
                className="-ml-3"
                onClick={() => setAskDiscard(true)}
              >
                {t("orderEditor_discardDraft")}
              </Button>
            ) : null}
          </div>
          {stage === "awaiting-signature" ? (
            /* Not signed yet: it can come back to be edited further (owner,
               2026-10-14). */
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-fit"
              onClick={() => {
                moveOrderBackToDraft(queue.key, signing);
                returnOrderToDraft(queue.key);
                setView("order");
                notify.neutral(t("orderEditor_backToDraftSendItFor"), { icon: Undo2Icon });
              }}
            >
              {t("orderEditor_moveBackToDraft")}
            </Button>
          ) : null}
          {finished ? null : (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3 sm:ml-auto">
              {/* What is left before the order can go, each a way to its field; gone once
                  nothing is (design review 2026-12-10, 1.16). */}
              {sendGaps.length > 0 ? (
                <>
                  <p className="flex flex-wrap items-center gap-x-1 text-body-compact text-muted-foreground">
                    <span>{t("orderEditor_left")}</span>
                    {sendGaps.map((gap, index) => (
                      <React.Fragment key={gap}>
                        {index > 0 ? <span aria-hidden>·</span> : null}
                        <Button
                          type="button"
                          variant="link"
                          className="h-auto min-h-10 px-1 text-body-compact text-muted-foreground hover:text-foreground"
                          onClick={() => jumpTo(gap)}
                        >
                          {gap === "attendance"
                            ? t("orderEditor_gapAttendance")
                            : gap === "text"
                              ? t("orderEditor_gapOrderText")
                              : t("orderEditor_gapNextHearing")}
                        </Button>
                      </React.Fragment>
                    ))}
                  </p>
                  <Separator orientation="vertical" className="hidden h-6 bg-hairline sm:block" />
                </>
              ) : null}
              {rules.alternative ? (
                <>
                  <OrderTypeControl type={type} rules={rules} onChange={setType} />
                  <Separator orientation="vertical" className="hidden h-6 bg-hairline sm:block" />
                </>
              ) : null}
              <OrderSaveIndicator />
              <Button
                type="button"
                className="w-full sm:w-fit"
                onClick={() => {
                  /* A gap the PRD holds the send on: no confirmation; the screen goes to
                     the first one in page order, focuses it and says what is missing
                     there (design review 2026-12-10, c15). */
                  const first = sendGaps[0];
                  if (first) {
                    setRefusedOn(first);
                    setView("order");
                    setMode("write");
                    refusal.refuse();
                    return;
                  }
                  /* Then the items' mandatory details (owner, 2026-11-27). */
                  if (gapItem || applicationGaps) {
                    setRefusedOn("items");
                    setView("workflow");
                    refusal.refuse();
                    return;
                  }
                  setRefusedOn(null);
                  refusal.reset();
                  setAskOpen(true);
                }}
              >
                {t("orderEditor_sendForSigning")}
              </Button>
            </div>
          )}
        </div>
      </footer>

      <AlertDialog open={askOpen} onOpenChange={setAskOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("orderEditor_sendThisOrderForSigning")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("orderEditor_itGoesToTheMagistrateIn")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common_back")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => finish()}>
              {t("orderEditor_sendForSigning")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Going to the alternative type with documents linked: it carries no links
          (`OTY-06`), so they come off — the plain alert (owner: confirmations are a
          question, one line, Back and the act). */}
      <AlertDialog open={askDropLinks} onOpenChange={setAskDropLinks}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("orderEditor_changeToType", {
                type: orderTypeLabel("alternative", rules),
              })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("orderEditor_typeCarriesNoLinks", {
                type: orderTypeLabel("alternative", rules),
                count: draft.links.length,
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common_back")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                setDraft((current) => ({
                  ...current,
                  orderType: "alternative",
                  links: [...linksForType(current.links, false)],
                }))
              }
            >
              {t("orderEditor_changeToTypeAction", {
                type: orderTypeLabel("alternative", rules),
              })}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Sent: the drafter's next move is the next draft, or the list (owner,
          2026-10-21). With no draft left, staying on this order is the other way out;
          otherwise Escape stays, to move it back to draft. */}
      <AlertDialog open={sentOpen} onOpenChange={setSentOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("orderEditor_sentForSigning")}</AlertDialogTitle>
            <AlertDialogDescription>
              It is in Pending orders, awaiting the magistrate.{" "}
              {nextDraft
                ? `Next draft: ${nextDraft.heading}, ${nextDraft.caseNumber}.`
                : "No other drafts are waiting."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            {nextDraft ? null : <AlertDialogCancel>{t("orderEditor_stayHere")}</AlertDialogCancel>}
            <AlertDialogAction
              variant={nextDraft ? "outline" : "default"}
              onClick={() => router.push(pendingOrdersHref(nextDraft ? "drafting" : undefined))}
            >
              {t("orderEditor_backToPendingOrders")}
            </AlertDialogAction>
            {nextDraft ? (
              <AlertDialogAction onClick={() => router.push(nextDraft.orderHref)}>
                {t("orderEditor_nextDraft")}
              </AlertDialogAction>
            ) : null}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={askDiscard} onOpenChange={setAskDiscard}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <ConfirmMark danger icon={FileXIcon} />
            <AlertDialogTitle>{t("orderEditor_discardThisDraft")}</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="block">{t("orderEditor_itsTextAndOrderDataAre")}</span>
              <IrreversibleNote>{t("orderEditor_thisCannotBeUndone")}</IrreversibleNote>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("orderEditor_keepTheDraft")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                setDraft(() => EMPTY_ORDER_DRAFT);
                removePendingOrder(queue.key);
                setView("order");
                notify.neutral(t("orderEditor_draftDiscarded"), { icon: Trash2Icon });
              }}
            >
              {t("orderEditor_discardDraft")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {wide || view === "workflow" ? null : (
        <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
          <SheetContent
            side="right"
            showCloseButton={false}
            className="w-full gap-0 p-0 sm:max-w-md"
          >
            <SheetTitle className="sr-only">{t("orderCasePanel_caseFile")}</SheetTitle>
            {casePanel("h-full min-h-0 rounded-none border-0 shadow-none", () =>
              setDrawerOpen(false),
            )}
          </SheetContent>
        </Sheet>
      )}

      <OrderTemplatesDialog
        open={shortcutsOpen}
        onOpenChange={setShortcutsOpen}
        caseType={filedType}
        onInsert={(shortcut) => {
          setDraft((current) => ({
            ...current,
            body: appendShortcut(current.body ?? { html: "", text: "" }, shortcut),
          }));
          noteOrderTextEdited(queue.key);
          setRevision((value) => value + 1);
          setShortcutsOpen(false);
        }}
      />

      {applicationDialog?.((id, decision) => decideOnly(setDraft, id, decision))}
    </div>
  );
}
