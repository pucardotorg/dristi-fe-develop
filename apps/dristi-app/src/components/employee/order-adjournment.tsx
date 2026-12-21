"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { OrderDataLabel } from "@/components/employee/order-sections";
import { StatusFieldError } from "@/components/feedback";
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxList,
  ComboboxValue,
  useComboboxAnchor,
} from "@/components/ui/combobox";
import { Label } from "@/components/ui/label";
import { SegmentedControl, SegmentedControlItem } from "@/components/ui/segmented-control";
import { Input } from "@/components/ui/input";
import {
  ADJOURNMENT_REASON_IDS,
  adjournmentGaps,
  answerAdjourned,
  chooseReasons,
  type Adjournment,
  type AdjournmentReasonId,
} from "@/lib/employee/adjournment";
import { cn } from "@/lib/utils";

type OrderAdjournmentProps = {
  value: Adjournment;
  onChange: (next: Adjournment) => void;
  disabled: boolean;
  /** Send for signing refused over this section's gap; a new attempt replays the line. */
  refusal: number;
};

const REASON_KEY = {
  "process-update": "orderAdjournment_processUpdateAwaited",
  "complainant-steps": "orderAdjournment_complainantStepsPending",
  "accused-steps": "orderAdjournment_accusedStepsPending",
  "external-steps": "orderAdjournment_externalPartyStepsPending",
  "complainant-absent": "orderAdjournment_complainantAbsent",
  "accused-absent": "orderAdjournment_accusedAbsent",
  "complainant-time": "orderAdjournment_complainantSoughtTime",
  "accused-time": "orderAdjournment_accusedSoughtTime",
  "witness-absent": "orderAdjournment_witnessAbsent",
  "court-steps": "orderAdjournment_courtStepsPending",
  "court-not-functioning": "orderAdjournment_courtNotFunctioning",
  other: "orderAdjournment_other",
} as const satisfies Record<AdjournmentReasonId, string>;

const INVALID_RING =
  "border-destructive ring-3 ring-destructive/20 dark:border-destructive/50 dark:ring-destructive/40";

/**
 * **Adjournment** — a hearing's order data asks whether the hearing was adjourned. No
 * answer is pre-filled: it is always the order data filler's own. On Yes, the reasons
 * the system can tell come ticked, marked as filled in, and any can be added or removed.
 */
export function OrderAdjournment({ value, onChange, disabled, refusal }: OrderAdjournmentProps) {
  const t = useTranslations();
  const anchor = useComboboxAnchor();
  const gaps = adjournmentGaps(value);
  const answerMissing = refusal > 0 && gaps.includes("answer");
  const detailsMissing = refusal > 0 && gaps.includes("details");
  const detailsRequired = value.reasons.includes("other");
  const label = (id: AdjournmentReasonId) => t(REASON_KEY[id]);
  /* A–Z by what the list says, with Other last; the chosen ones read in the same order. */
  const byLabel = (a: AdjournmentReasonId, b: AdjournmentReasonId) =>
    Number(a === "other") - Number(b === "other") || label(a).localeCompare(label(b));
  const ordered = [...ADJOURNMENT_REASON_IDS].sort(byLabel);
  const answer = value.adjourned === undefined ? "" : value.adjourned ? "yes" : "no";

  return (
    <section
      id="order-adjournment"
      aria-labelledby="order-adjournment-heading"
      className="flex min-w-0 flex-col gap-3"
    >
      <OrderDataLabel id="order-adjournment-heading">
        {t("orderAdjournment_adjournment")}
      </OrderDataLabel>

      <div className="flex min-w-0 flex-col gap-2">
        <span id="order-adjournment-question" className="text-body-compact font-medium">
          {t("orderAdjournment_wasThisHearingAdjourned")}
        </span>
        <SegmentedControl
          type="single"
          aria-labelledby="order-adjournment-question"
          value={answer}
          disabled={disabled}
          /* Either/or once answered: pressing the chosen segment again keeps it. */
          onValueChange={(next) => {
            if (next === "yes" || next === "no") onChange(answerAdjourned(value, next === "yes"));
          }}
          className={cn("w-full", answerMissing && INVALID_RING)}
        >
          <SegmentedControlItem value="yes" className="flex-1">
            {t("orderAdjournment_yes")}
          </SegmentedControlItem>
          <SegmentedControlItem value="no" className="flex-1">
            {t("orderAdjournment_no")}
          </SegmentedControlItem>
        </SegmentedControl>
        {answerMissing ? (
          <StatusFieldError attempt={refusal}>
            {t("orderAdjournment_neededBeforeSendingForSigning")}
          </StatusFieldError>
        ) : null}
      </div>

      {value.adjourned ? (
        <>
          <div className="flex min-w-0 flex-col gap-2">
            <Label htmlFor="order-adjournment-reasons" className="text-body-compact">
              {t("orderAdjournment_reasonForAdjournment")}
            </Label>
            <Combobox
              multiple
              items={ordered}
              value={[...value.reasons]}
              onValueChange={(next: AdjournmentReasonId[]) => onChange(chooseReasons(value, next))}
              itemToStringLabel={label}
              autoHighlight
              disabled={disabled}
            >
              <ComboboxChips ref={anchor}>
                <ComboboxValue>
                  {(reasons: AdjournmentReasonId[]) => (
                    <>
                      {[...reasons].sort(byLabel).map((id) => (
                        <ComboboxChip key={id}>
                          {label(id)}
                          {value.autoFilled.includes(id) ? (
                            <span className="font-normal text-muted-foreground">
                              {t("orderAdjournment_autoFilled")}
                            </span>
                          ) : null}
                        </ComboboxChip>
                      ))}
                      <ComboboxChipsInput
                        id="order-adjournment-reasons"
                        autoComplete="off"
                        placeholder={
                          reasons.length ? undefined : t("orderAdjournment_chooseReasons")
                        }
                      />
                    </>
                  )}
                </ComboboxValue>
              </ComboboxChips>
              <ComboboxContent anchor={anchor}>
                <ComboboxEmpty>{t("orderAdjournment_noMatchingReason")}</ComboboxEmpty>
                <ComboboxList>
                  {(id: AdjournmentReasonId) => (
                    <ComboboxItem key={id} value={id}>
                      {label(id)}
                    </ComboboxItem>
                  )}
                </ComboboxList>
              </ComboboxContent>
            </Combobox>
          </div>

          <div className="flex min-w-0 flex-col gap-2">
            <Label htmlFor="order-adjournment-details" className="text-body-compact">
              {t("orderAdjournment_details")}
              {detailsRequired ? null : (
                <span className="font-normal text-muted-foreground">
                  {" "}
                  {t("orderAdjournment_optional")}
                </span>
              )}
            </Label>
            <Input
              id="order-adjournment-details"
              value={value.details}
              disabled={disabled}
              aria-invalid={detailsMissing || undefined}
              onChange={(event) => onChange({ ...value, details: event.target.value })}
            />
            {detailsMissing ? (
              <StatusFieldError attempt={refusal}>
                {t("orderAdjournment_neededWhenOtherIsChosen")}
              </StatusFieldError>
            ) : null}
          </div>
        </>
      ) : null}
    </section>
  );
}
