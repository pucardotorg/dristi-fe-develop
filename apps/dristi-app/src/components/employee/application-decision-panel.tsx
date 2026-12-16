"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { Identifier } from "@/components/chrome/identifier";
import {
  ApplicationQuickOrder,
  type QuickOrderHandle,
  type QuickOrderRequest,
} from "@/components/employee/application-quick-order";
import { ListingDateField } from "@/components/employee/listing-date-field";
import { useCourtRole } from "@/components/employee/use-court-role";
import { useOrderSigning } from "@/components/employee/use-order-signing";
import { usePendingOrders } from "@/components/employee/use-pending-orders";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { SegmentedControl, SegmentedControlItem } from "@/components/ui/segmented-control";
import {
  canDraftOrder,
  canSignOrder,
  acceptanceNeedsHearingDate,
  canTakeSystemAction,
  decisionText,
  discardOrder,
  dismissalText,
  objectionDeadline,
  setADateUsed,
  signOrder,
  type CourtSeat,
  type LifecycleApplication,
} from "@/lib/applications/lifecycle";
import { allotOrderId, applyStep, type Result } from "@/lib/applications/store";
import { formatCaseDate } from "@/lib/cases/types";
import { applicationOrderHref } from "@/lib/employee/application-order-decision";
import { nextApplicationOrderKey } from "@/lib/employee/application-order-draft";
import {
  initialApplicationOutcome,
  setApplicationOutcome,
  type ApplicationOutcome,
} from "@/lib/employee/application-outcome";
import { queueOf, shortDate } from "@/lib/employee/application-queue";
import { caseOf, nextHearingOf } from "@/lib/employee/application-tasks";
import { orderDraftKey } from "@/lib/employee/order-door";
import { EMPTY_ORDER_DRAFT } from "@/lib/employee/order-draft";
import { updateOrderDraft } from "@/lib/employee/order-drafts";
import {
  pendingOrderHref,
  pendingOrderStage,
  pendingOrderStageLabel,
} from "@/lib/employee/pending-orders";
import { StatusLine, notify } from "@/components/feedback";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { translateText } from "@/i18n/translate-text";

/* ─────────────────────────────── what can be done with it ──────────────────────────── */

/** One answer to the panel's question, from its one segmented control. */
type Choice = "onboard" | "defer" | "dismiss" | "accept" | "reject" | "move" | "list";

type Panel = {
  /** The option chosen in the panel's segmented control; none yet on a decision. */
  choice: Choice | null;
  /** Onboarding: list it for a date, or take it up now. */
  when: "date" | "now";
  /** A listing date — on onboarding, or listing one taken up today after all. */
  date: Date | undefined;
  invite: boolean;
  defer: Date | undefined;
  /** Relisting one listed ahead, or moving the date of one due. */
  relist: Date | undefined;
};

const CHOICE_LABEL: Record<Choice, string> = {
  onboard: "applicationDecisionPanel_onboard",
  defer: "applicationDecisionPanel_deferReview",
  dismiss: "applicationDecisionPanel_dismiss",
  accept: "Accept",
  reject: "applicationDecisionPanel_reject",
  move: "applicationDecisionPanel_moveDate",
  list: "applicationDecisionPanel_listForADate",
};

function dayOfDate(date: Date | undefined): string {
  if (!date) return "";
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function dateOfDay(day: string | undefined): Date | undefined {
  if (!day) return undefined;
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/**
 * The right-hand panel: one question for this application, answered here.
 *
 * **One pattern for every open state** (owner, 2026-10-15): the heading, one segmented
 * control of what can be done, the chosen option's fields under it, and — once the answer
 * is complete — its order right there, its words and its Sign or Send (owner, 2026-11-30:
 * the act beside the choice, not a primary at the foot opening a pop-up). Changing your mind is picking another segment —
 * there is no Back and no banner link — and what was entered under each stays.
 *
 * - **Pending review** — Onboard · Defer review · Dismiss, Onboard chosen (owner,
 *   2026-10-07). Onboarding asks when the court will take it up: listed for a later date
 *   (pre-filled with the next hearing, `ALC-10`; the other party asked to object by
 *   default, `ALC-11`, `ALC-25`) or taken up now (`ALC-08`). A deferred review reads the
 *   same, with the date it was deferred to.
 * - **Pending decision, due** — Accept · Reject · Move date, nothing chosen: a judgment
 *   is never answered in advance. Taken up today, the third is List for a date instead —
 *   onboarding stays done (product, 2026-10-08).
 * - **Listed ahead** — it waits for its date; only the date can change (`ALC-15`).
 * - **Closed** — the order that closed it, and what happened when.
 *
 * **Every option is the start of an order** (owner, 2026-10-21): the panel keeps main's
 * options exactly, and its answers are a subset of the order data's Application item
 * (`application-outcome.ts`). The primary writes them into that item and opens the order
 * screen; nothing moves the application here. It moves once the order is signed and its
 * order data complete (`application-outcome-steps.ts`). An order drafted here before the
 * order screen took over still shows, to sign or discard.
 *
 * Who may do what follows `ALC-22`, widened for now to the bench clerk (owner,
 * 2026-10-13): onboarding and every date are the magistrate's or bench clerk's; any court
 * seat drafts an order; only the magistrate signs it. A seat without the system acts is
 * offered only the orders.
 */
export function ApplicationDecisionPanel({
  app,
  on,
  view,
  lead,
  onDone,
}: {
  app: LifecycleApplication;
  on: string;
  /** Shown above the action, in the same scroll: the facts the bench checks first. */
  lead?: React.ReactNode;
  /** The list being worked, carried to the order screen for the way back. */
  view: string;
  /** An order passed from the quick order: say so, and move on to the next. */
  onDone: (message: string) => void;
}) {
  const t = useTranslations();
  const router = useRouter();
  const seat = useCourtRole() as CourtSeat;
  const mayAct = canTakeSystemAction(seat);
  const mayDraft = canDraftOrder(seat);
  const suggestion = nextHearingOf(app, on);
  const hearing = { day: suggestion };
  const queue = queueOf(app, on);

  const [panel, setPanel] = React.useState<Panel>(() => ({
    choice: app.status === "pending-review" ? (mayAct ? "onboard" : "dismiss") : null,
    when: "date",
    date: dateOfDay(suggestion),
    invite: true,
    defer: dateOfDay(suggestion),
    relist: dateOfDay(suggestion),
  }));
  const [error, setError] = React.useState<string | null>(null);
  const record = caseOf(app);
  const other = app.side === "complainant" ? "accused" : "complainant";
  const named = t("applicationDecisionPanel_theApplicationForToLowerCase", {
    toLowerCase: app.typeLabel.toLowerCase(),
    side: app.side,
  });
  /* The order already started on this application, in the editor's own list. */
  const orders = usePendingOrders();
  const signing = useOrderSigning();
  const orderKey = nextApplicationOrderKey(app);
  const started = orders[orderKey];
  const stage = started ? pendingOrderStage(started, signing) : null;
  const set = (patch: Partial<Panel>) => setPanel((current) => ({ ...current, ...patch }));

  function run(result: Result, message: string) {
    if (!result.ok) {
      setError(result.error);
      return false;
    }
    setError(null);
    notify.success(message);
    return true;
  }

  /**
   * Open the order with the panel's answers already in its Application item. Written
   * over whatever the item held, so a changed mind in the panel is what the order shows;
   * the order's text and other items stay as they were.
   */
  function toOrder(answers: Partial<ApplicationOutcome>) {
    updateOrderDraft(
      orderDraftKey(orderKey),
      (current) => ({
        ...current,
        applicationOutcome: setApplicationOutcome(initialApplicationOutcome(), answers),
      }),
      { ...EMPTY_ORDER_DRAFT, applicationOutcome: initialApplicationOutcome() },
    );
    router.push(applicationOrderHref(app.id, undefined, view));
  }

  /**
   * The order for the panel's answer, right under the choice (owner, 2026-11-30): the
   * court's words, signed or sent from there, the full order screen a link away
   * (`ApplicationQuickOrder`). Shown once the answer is complete (a date picked where one
   * is needed). Without a case to frame the order, a button to the order screen that
   * carries the answers there; the footer then has none, so the panel never shows two
   * buttons of that name doing different things (review on PR #93).
   */
  function act(complete: boolean, request: QuickOrderRequest): React.ReactNode {
    if (!complete) return null;
    if (!record) {
      return (
        <Button type="button" className="w-full" onClick={() => toOrder(request.answers)}>
          {t("applicationQuickOrder_openInOrderScreen")}
        </Button>
      );
    }
    return (
      <ApplicationQuickOrder
        ref={quickRef}
        /* A new answer or date starts again from the court's standard words. */
        key={`${request.title}|${request.text}`}
        application={app}
        record={record}
        request={request}
        on={on}
        hearing={hearing}
        view={view}
        onDone={onDone}
      />
    );
  }

  /** The standard words for a listing, and the objection called for. */
  function listingWords(day: string, invite: boolean, lead: string): string {
    return `${lead} It shall be listed on ${formatCaseDate(day)}.${
      invite
        ? ` The ${other} may file objections, if any, by ${formatCaseDate(objectionDeadline(day))}.`
        : ""
    }`;
  }

  /** Listed for a date, the other party asked to respond by the day before, or not. */
  function listed(day: string, invite: boolean): Partial<ApplicationOutcome> {
    return {
      decided: "no",
      responseNeeded: invite ? "yes" : "no",
      respondBy: invite ? objectionDeadline(day) : "",
      bringForwardOn: day,
    };
  }

  function openOrder() {
    router.push(applicationOrderHref(app.id, undefined, view));
  }

  /* The one way to the order screen (`ALC-18`), last in the footer. With an order drafted
     under the choice, it takes those words and answers there as a draft; with none, the
     order screen opens for something else entirely and the application stays as it is.
     (Owner, 2026-11-30: one button where "Open in order screen" and "Pass a different
     order instead" both went to the same place.) */
  const quickRef = React.useRef<QuickOrderHandle>(null);
  const differentOrder =
    mayDraft && record ? (
      <Button
        type="button"
        variant="ghost"
        className="w-full"
        onClick={() => (quickRef.current ? quickRef.current.openInOrderScreen() : openOrder())}
      >
        {t("applicationQuickOrder_openInOrderScreen")}
      </Button>
    ) : null;

  let body: React.ReactNode = null;
  let footer: React.ReactNode = null;

  if (queue === "closed" || queue === "archive") {
    body = <ClosedRecord app={app} />;
  } else if (app.pendingOrder) {
    body = (
      <>
        <PanelHeading
          title={
            canSignOrder(seat)
              ? t("applicationDecisionPanel_orderAwaitingYourSignature")
              : t("applicationDecisionPanel_awaitingTheMagistratesSignature")
          }
          lead={`Drafted on ${formatCaseDate(app.pendingOrder.draftedOn)}.`}
        />
        <OrderCard text={app.pendingOrder.text} />
      </>
    );
    footer = (
      <>
        {canSignOrder(seat) ? (
          <Button
            type="button"
            className="w-full"
            onClick={() => {
              const orderId = allotOrderId();
              const kind = app.pendingOrder?.kind;
              run(
                applyStep(app.id, (current) => signOrder(current, seat, orderId, on)),
                `Order ${orderId} signed. The application is ${
                  kind === "accept" ? "accepted" : kind === "reject" ? "rejected" : "dismissed"
                }.`,
              );
            }}
          >
            {t("applicationDecisionPanel_signOrder")}
          </Button>
        ) : null}
        <Button
          type="button"
          variant="ghost"
          className="w-full"
          onClick={() =>
            run(
              applyStep(app.id, (current) => discardOrder(current, on)),
              t("applicationDecisionPanel_draftDiscarded"),
            )
          }
        >
          {t("applicationDecisionPanel_discardDraft")}
        </Button>
      </>
    );
  } else if (started && stage && stage !== "triggered") {
    /* An order is under way: coming back here shows it, rather than asking the question
       it already answers. The application moves once that order is signed and its order
       data complete (`application-order-outcome.ts`). */
    /* Nothing to fill in, so the act sits under its heading, not at the panel's foot. */
    body = (
      <div className="flex flex-col gap-4">
        <PanelHeading
          title={t("applicationDecisionPanel_orderInProgress")}
          lead={`${pendingOrderStageLabel(stage)}. The application moves once the order is signed.`}
        />
        <Button
          type="button"
          className="w-full"
          onClick={() =>
            router.push(stage === "drafting" ? started.orderHref : pendingOrderHref(orderKey))
          }
        >
          {t("applicationDecisionPanel_openTheOrder")}
        </Button>
      </div>
    );
  } else if (app.status === "pending-review" && app.review) {
    const deferredBefore = setADateUsed(app);
    const later = app.review.dueOn > on;
    const choices: Choice[] = mayAct
      ? ["onboard", "defer", "dismiss"]
      : mayDraft
        ? ["dismiss"]
        : [];
    const choice = panel.choice && choices.includes(panel.choice) ? panel.choice : null;
    body = (
      <>
        <div className="flex flex-col gap-3">
          <PanelHeading
            title={t("applicationDecisionPanel_actionOnTheApplication")}
            lead={later ? `Review deferred to ${formatCaseDate(app.review.dueOn)}.` : undefined}
          />
          {/* A choice of one is no choice: a seat that can only dismiss is not shown a
              control with one segment, only the act. */}
          {choices.length > 1 ? (
            <Choices value={choice} choices={choices} onChange={(next) => set({ choice: next })} />
          ) : null}
        </div>

        {choice === "onboard" ? (
          <>
            <Field>
              <FieldLabel id={`${app.id}-when`}>
                {t("applicationDecisionPanel_whenWillItBeDecided")}
              </FieldLabel>
              <SegmentedControl
                type="single"
                size="compact"
                value={panel.when}
                onValueChange={(value) => {
                  if (value) set({ when: value as Panel["when"] });
                }}
                aria-labelledby={`${app.id}-when`}
                className="w-full [&>*]:flex-1 [&>*>span]:w-full"
              >
                <SegmentedControlItem value="date" className="flex-1">
                  {t("applicationDecisionPanel_onADate")}
                </SegmentedControlItem>
                <SegmentedControlItem value="now" className="flex-1">
                  {t("applicationDecisionPanel_today")}
                </SegmentedControlItem>
              </SegmentedControl>
              {panel.when === "now" ? (
                <FieldDescription>
                  {t("applicationDecisionPanel_itIsNumberedNowAndYou")}
                </FieldDescription>
              ) : null}
            </Field>
            {panel.when === "date" ? (
              <ListingFields
                idPrefix={`${app.id}-list`}
                date={panel.date}
                invite={panel.invite}
                hearing={hearing}
                on={on}
                onDate={(date) => set({ date })}
                onInvite={(invite) => set({ invite })}
              />
            ) : null}
          </>
        ) : null}

        {choice === "defer" ? (
          <>
            {deferredBefore ? (
              <StatusLine tone="warning" still>
                {t("applicationDecisionPanel_reviewOfThisApplicationHasAlready")}
              </StatusLine>
            ) : null}
            <ListingDateField
              id={`${app.id}-defer`}
              label={t("applicationDecisionPanel_deferReviewTo")}
              value={panel.defer}
              on={on}
              hearing={hearing}
              onChange={(defer) => set({ defer })}
            />
          </>
        ) : null}
      </>
    );

    let primary: React.ReactNode = null;
    if (choice === "onboard") {
      const listedOn = dayOfDate(panel.date);
      const valid = panel.when === "now" || (listedOn && listedOn > on);
      primary =
        /* Taken up today, the decision is the order's: the order screen. */
        panel.when === "now" ? (
          <Button type="button" className="w-full" onClick={() => toOrder({ onboard: "yes" })}>
            {t("applicationDecisionPanel_onboardAndDecideNow")}
          </Button>
        ) : (
          act(Boolean(valid), {
            title: t("applicationDecisionPanel_onboardAndList"),
            text: listingWords(
              listedOn,
              panel.invite,
              t("applicationDecisionPanel_namedIsTakenOnFile", { named }),
            ),
            answers: { onboard: "yes", ...listed(listedOn, panel.invite) },
          })
        );
    } else if (choice === "defer") {
      const deferOn = dayOfDate(panel.defer);
      primary = act(Boolean(deferOn) && deferOn > on, {
        title: t("applicationDecisionPanel_deferReview"),
        text: `Review of ${named.charAt(0).toLowerCase()}${named.slice(1)} is deferred to ${formatCaseDate(deferOn)}.`,
        answers: {
          onboard: "no",
          decided: "no",
          responseNeeded: "no",
          bringForwardOn: deferOn,
        },
      });
    } else if (choice === "dismiss") {
      primary = act(true, {
        title: t("applicationDecisionPanel_dismissApplication"),
        text: dismissalText(app, formatCaseDate(app.submittedOn ?? app.createdOn)),
        /* [DERIVED] Disposed: the decision list has no Dismissed. */
        answers: { onboard: "no", decided: "yes", decision: "disposed" },
      });
    }
    body = (
      <>
        {body}
        {primary}
      </>
    );
    footer = differentOrder;
  } else if (app.status === "pending-decision" && app.decide) {
    const later = app.decide.dueOn > on;
    const takenNow = mayAct && app.decide.mode === "now" && app.onboardedOn === on;

    if (later) {
      const relistOn = dayOfDate(panel.relist);
      body = (
        <>
          <PanelHeading
            title={t("applicationDecisionPanel_listedForFormatCaseDate", {
              formatCaseDate: formatCaseDate(app.decide.dueOn),
            })}
            lead={`Orders may be passed on or after that date${
              app.objectionsInvited ? ", once the time for objections has expired" : ""
            }.`}
          />
          {mayAct ? (
            <ListingDateField
              id={`${app.id}-relist`}
              label={t("applicationDecisionPanel_relistOn")}
              value={panel.relist}
              on={on}
              hearing={hearing}
              hint={
                app.objectionsInvited
                  ? t("applicationDecisionPanel_theTimeForObjectionsMovesTo")
                  : undefined
              }
              onChange={(relist) => set({ relist })}
            />
          ) : null}
        </>
      );
      if (mayAct) {
        body = (
          <>
            {body}
            {act(Boolean(relistOn) && relistOn > on, {
              title: t("applicationDecisionPanel_relist"),
              text: `${named} is relisted on ${formatCaseDate(relistOn)}.`,
              answers: { decided: "no", responseNeeded: "no", bringForwardOn: relistOn },
            })}
          </>
        );
      }
      footer = differentOrder;
    } else {
      /* A judgment, so nothing is chosen in advance, and there is no primary until it is
         (owner, 2026-10-14; kept 2026-11-30). Unchosen, the options are drawn in full so
         the control reads as a question, not as disabled (`Choices`). */
      const choices: Choice[] = [
        ...(mayDraft ? (["accept", "reject"] as const) : []),
        ...(mayAct ? [takenNow ? ("list" as const) : ("move" as const)] : []),
      ];
      const choice = panel.choice && choices.includes(panel.choice) ? panel.choice : null;
      body = (
        <>
          <div className="flex flex-col gap-3">
            <PanelHeading
              title={t("applicationDecisionPanel_actionOnTheApplication")}
              lead={
                takenNow ? (
                  <>
                    {t("applicationDecisionPanel_onboardedTodayAs")}
                    {app.applicationNumber ? (
                      <Identifier
                        value={app.applicationNumber}
                        label={t("applicationDecisionPanel_applicationNumber")}
                      />
                    ) : null}
                  </>
                ) : undefined
              }
            />
            {choices.length > 0 ? (
              <Choices
                value={choice}
                choices={choices}
                onChange={(next) => set({ choice: next })}
              />
            ) : null}
          </div>

          {choice === "move" ? (
            <ListingDateField
              id={`${app.id}-move`}
              label={t("applicationDecisionPanel_decideItOn")}
              value={panel.relist}
              on={on}
              hearing={hearing}
              hint={
                app.objectionsInvited
                  ? t("applicationDecisionPanel_theTimeForObjectionsMovesTo")
                  : undefined
              }
              onChange={(relist) => set({ relist })}
            />
          ) : null}

          {choice === "list" ? (
            <ListingFields
              idPrefix={`${app.id}-later`}
              date={panel.date}
              invite={panel.invite}
              hearing={hearing}
              on={on}
              onDate={(date) => set({ date })}
              onInvite={(invite) => set({ invite })}
            />
          ) : null}
        </>
      );

      let primary: React.ReactNode = null;
      if (choice === "accept" || choice === "reject") {
        primary = act(true, {
          title:
            choice === "accept"
              ? t("applicationDecisionPanel_acceptApplication")
              : t("applicationDecisionPanel_rejectApplication"),
          text: decisionText(app, choice),
          answers: {
            decided: "yes",
            decision: choice === "accept" ? "allowed" : "disallowed",
            workflowTriggered: choice === "accept" ? "yes" : "no",
          },
          needsHearingDate: choice === "accept" && acceptanceNeedsHearingDate(app.type),
        });
      } else if (choice === "move") {
        const moveOn = dayOfDate(panel.relist);
        primary = act(Boolean(moveOn) && moveOn > on, {
          title: t("applicationDecisionPanel_moveTheDate"),
          text: `${named} is to be decided on ${formatCaseDate(moveOn)}.`,
          answers: { decided: "no", responseNeeded: "no", bringForwardOn: moveOn },
        });
      } else if (choice === "list") {
        const listedOn = dayOfDate(panel.date);
        primary = act(Boolean(listedOn) && listedOn > on, {
          title: t("applicationDecisionPanel_listForADate"),
          text: listingWords(
            listedOn,
            panel.invite,
            t("applicationDecisionPanel_namedIsNotTakenUpToday", { named }),
          ),
          answers: listed(listedOn, panel.invite),
        });
      }
      body = (
        <>
          {body}
          {primary}
        </>
      );
      footer = differentOrder;
    }
  }

  return (
    <aside
      aria-label={t("applicationDecisionPanel_actionOnTheApplication")}
      className="flex min-h-0 flex-col border-t border-hairline bg-card lg:border-t-0 lg:border-l"
    >
      {/* One flat column, no boxes: what the bench checks first, then, under a rule, what
          to do. White against the viewer's warm well is what parts the two. */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5">
        {lead}
        <div className={cn("flex flex-col gap-4 py-5", lead && "border-t border-hairline")}>
          {body}
          {error ? <StatusLine tone="error">{error}</StatusLine> : null}
        </div>
      </div>
      {footer ? (
        <div className="flex shrink-0 flex-col gap-1 border-t border-hairline px-5 py-3">
          {footer}
        </div>
      ) : null}
    </aside>
  );
}

/** The panel's one choice, as the DS segmented control, the full width of the panel. */
function Choices({
  value,
  choices,
  onChange,
}: {
  value: Choice | null;
  choices: Choice[];
  onChange: (choice: Choice) => void;
}) {
  const t = useTranslations();
  return (
    <SegmentedControl
      type="single"
      size="compact"
      value={value ?? ""}
      onValueChange={(next) => {
        if (next) onChange(next as Choice);
      }}
      aria-label={t("applicationDecisionPanel_actionOnTheApplication")}
      className="w-full [&>*]:flex-1 [&>*>span]:w-full"
    >
      {choices.map((choice) => (
        <SegmentedControlItem
          key={choice}
          value={choice}
          /* Nothing chosen yet: every option in full ink, so an open question never reads
             as a disabled control (the DS mutes unselected segments beside a selected one). */
          className={cn("flex-1", !value && "text-foreground")}
        >
          {translateText(t, CHOICE_LABEL[choice])}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}

function PanelHeading({ title, lead }: { title: string; lead?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <h2 className="text-body font-semibold">{title}</h2>
      {lead ? <p className="text-body-compact text-muted-foreground">{lead}</p> : null}
    </div>
  );
}

/** A date for the listing, and whether the other party is asked to object. */
function ListingFields({
  idPrefix,
  date,
  invite,
  hearing,
  on,
  onDate,
  onInvite,
}: {
  idPrefix: string;
  date: Date | undefined;
  invite: boolean;
  hearing: { day: string | undefined };
  on: string;
  onDate: (date: Date | undefined) => void;
  onInvite: (invite: boolean) => void;
}) {
  const t = useTranslations();
  const day = dayOfDate(date);
  return (
    <>
      <ListingDateField
        id={`${idPrefix}-date`}
        label={t("applicationDecisionPanel_listingDate")}
        value={date}
        on={on}
        hearing={hearing}
        onChange={onDate}
      />
      {/* The objection is a question of its own, not a tick-box under the date (owner,
          2026-10-08): a well, with the question, its answer and what follows from it. */}
      <div className="rounded-lg border border-hairline bg-surface-sunken p-4">
        <Field>
          <FieldLabel id={`${idPrefix}-objection`}>
            {t("applicationDecisionPanel_callForObjections")}
          </FieldLabel>
          <SegmentedControl
            type="single"
            size="compact"
            value={invite ? "yes" : "no"}
            onValueChange={(value) => {
              if (value) onInvite(value === "yes");
            }}
            aria-labelledby={`${idPrefix}-objection`}
            aria-describedby={`${idPrefix}-objection-note`}
            className="w-full [&>*]:flex-1 [&>*>span]:w-full"
          >
            <SegmentedControlItem value="yes" className="flex-1">
              {t("applicationDecisionPanel_yes")}
            </SegmentedControlItem>
            <SegmentedControlItem value="no" className="flex-1">
              {t("applicationDecisionPanel_no")}
            </SegmentedControlItem>
          </SegmentedControl>
          <FieldDescription id={`${idPrefix}-objection-note`}>
            {invite
              ? day
                ? t("applicationDecisionPanel_theOppositePartyMayFileObjections", {
                    formatCaseDate: formatCaseDate(objectionDeadline(day)),
                  })
                : t("applicationDecisionPanel_objectionsIfAnyToBeFiled")
              : t("applicationDecisionPanel_objectionsAreNotCalledForThe")}
          </FieldDescription>
        </Field>
      </div>
    </>
  );
}

/** An order's opening words: the one awaiting signature, or the one that closed it. */
function OrderCard({ text }: { text: string }) {
  const t = useTranslations();
  return (
    <section className="flex flex-col gap-2 rounded-lg border border-hairline bg-surface-sunken p-4">
      <h3 className="text-body-compact font-medium">{t("applicationDecisionPanel_order")}</h3>
      <p className="line-clamp-4 text-body-compact">{text}</p>
    </section>
  );
}

function ClosedRecord({ app }: { app: LifecycleApplication }) {
  const t = useTranslations();
  return (
    <>
      <PanelHeading
        title={
          app.linkedOrder
            ? `${app.status === "accepted" ? "Accepted" : app.status === "rejected" ? "Rejected" : "Dismissed"} on ${formatCaseDate(app.linkedOrder.signedOn)}`
            : t("applicationDecisionPanel_closed")
        }
        lead={
          app.linkedOrder
            ? `Order ${app.linkedOrder.id}${app.workflowResult ? ` · ${app.workflowResult}` : ""}`
            : undefined
        }
      />
      {app.linkedOrder ? <OrderCard text={app.linkedOrder.text} /> : null}
      <section className="flex flex-col gap-4">
        <h3 className="text-body font-semibold">{t("applicationDecisionPanel_history")}</h3>
        <ol className="flex flex-col gap-2">
          {app.history.map((event, index) => (
            <li key={index} className="grid grid-cols-[6rem_1fr] gap-3 text-body-compact">
              <span className="tabular-nums text-muted-foreground">{shortDate(event.on)}</span>
              <span>{translateText(t, event.text)}</span>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
