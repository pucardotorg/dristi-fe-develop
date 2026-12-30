"use client";

import * as React from "react";
import { RESOLVE_IN_PLACE } from "@/components/chrome/motion";
import { useTranslations } from "next-intl";

import { OrderDataRow } from "@/components/employee/order-sections";
import { StatusFieldControl, StatusFieldError } from "@/components/feedback";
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
import { Field } from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import { SegmentedControl, SegmentedControlItem } from "@/components/ui/segmented-control";
import { Textarea } from "@/components/ui/textarea";
import {
  hearingBusinessGap,
  NO_BUSINESS_REASON_LABEL,
  NO_BUSINESS_REASONS,
  noBusinessReasons,
  withReasons,
  type HearingBusiness,
  type HearingBusinessGap,
  type NoBusinessReason,
} from "@/lib/employee/hearing-business";
import type { Appearance, OrderDraft } from "@/lib/employee/order-draft";
import { cn } from "@/lib/utils";

/**
 * Whether the hearing had any business, last in a hearing's order data (`ADJ-01`; owner,
 * 2026-12-30): by then the items above it say what was done. Yes asks
 * nothing more. No asks why, starting from who attendance marked absent.
 */
export function HearingBusinessSection({
  business,
  appearances,
  marks,
  onChange,
  disabled,
  attempt = 0,
}: {
  business: HearingBusiness | undefined;
  appearances: readonly Appearance[];
  marks: OrderDraft["marks"];
  onChange: (next: HearingBusiness) => void;
  disabled: boolean;
  /** Mark order data complete refused over this section (`useRefusal`). */
  attempt?: number;
}) {
  const t = useTranslations();
  const anchor = useComboboxAnchor();
  const id = React.useId();
  const sectionRef = React.useRef<HTMLElement>(null);
  /* The two questions No opens settle in when it is pressed, not on arrival. */
  const [answered, setAnswered] = React.useState(false);
  const reasons = noBusinessReasons(business, appearances, marks);
  const reasonIds = reasons.map((entry) => entry.id);
  const needsDetails = reasonIds.includes("other");
  const label = (reason: NoBusinessReason) => t(NO_BUSINESS_REASON_LABEL[reason]);

  /* The refusal belongs to the gap it was made over: answering No must not open the next
     question already in error. */
  const gap = hearingBusinessGap(business, appearances, marks);
  const [refused, setRefused] = React.useState<{ gap: HearingBusinessGap | null; at: number }>({
    gap: null,
    at: attempt,
  });
  if (attempt !== refused.at) setRefused({ gap, at: attempt });
  const refusedOver = (name: HearingBusinessGap) =>
    refused.gap === name && gap === name ? attempt : 0;
  const answerRefused = refusedOver("answer");
  const reasonsRefused = refusedOver("reasons");
  const detailsRefused = refusedOver("details");

  if (disabled) {
    /* A finished record reads as text, not as greyed-out controls. */
    return (
      <OrderDataRow
        id={`${id}-heading`}
        label={t("hearingBusiness_question")}
        value={
          <>
            <p>
              {business?.done === undefined
                ? t("hearingBusiness_notAnswered")
                : business.done
                  ? t("hearingBusiness_yes")
                  : [t("hearingBusiness_no"), reasonIds.map(label).join(", ")]
                      .filter(Boolean)
                      .join(". ")}
            </p>
            {business?.done === false && business.details?.trim() ? (
              <p>{business.details}</p>
            ) : null}
          </>
        }
      />
    );
  }

  return (
    <OrderDataRow
      ref={sectionRef}
      id={`${id}-heading`}
      label={t("hearingBusiness_question")}
      className="scroll-mb-32 lg:scroll-mb-24"
      control={
        <Field data-invalid={answerRefused > 0 || undefined} className="w-auto shrink-0">
          <StatusFieldControl attempt={answerRefused}>
            <SegmentedControl
              type="single"
              size="compact"
              aria-labelledby={`${id}-heading`}
              value={business?.done === undefined ? "" : business.done ? "yes" : "no"}
              /* Radix hands back "" when the chosen segment is pressed again; an answer
                 once given is changed, not cleared. */
              onValueChange={(next) => {
                if (!next) return;
                setAnswered(true);
                onChange({ ...business, done: next === "yes" });
                /* No opens two fields under the panel's fold: bring them up. */
                if (next === "no") {
                  window.requestAnimationFrame(() =>
                    sectionRef.current?.scrollIntoView({ block: "nearest" }),
                  );
                }
              }}
              /* The DS invalid ring, which the segmented control has no state for. */
              className={cn(
                "rounded-lg",
                answerRefused > 0 && "ring-3 ring-destructive/20 dark:ring-destructive/40",
              )}
            >
              <SegmentedControlItem value="yes">{t("hearingBusiness_yes")}</SegmentedControlItem>
              <SegmentedControlItem value="no">{t("hearingBusiness_no")}</SegmentedControlItem>
            </SegmentedControl>
          </StatusFieldControl>
        </Field>
      }
    >
      {answerRefused > 0 ? (
        <StatusFieldError attempt={answerRefused}>
          {t("hearingBusiness_chooseYesOrNo")}
        </StatusFieldError>
      ) : null}
      {business?.done === false ? (
        <div className={cn("flex min-w-0 flex-col gap-4", answered && RESOLVE_IN_PLACE)}>
          <Field data-invalid={reasonsRefused > 0 || undefined}>
            <Label htmlFor={`${id}-reasons`} className="text-body-compact font-medium">
              {t("hearingBusiness_whyNot")}
            </Label>
            <StatusFieldControl attempt={reasonsRefused}>
              <Combobox
                multiple
                items={NO_BUSINESS_REASONS}
                value={reasonIds}
                itemToStringLabel={label}
                onValueChange={(next: NoBusinessReason[]) =>
                  onChange(withReasons(business, next, appearances, marks))
                }
              >
                <ComboboxChips ref={anchor}>
                  <ComboboxValue>
                    {() => (
                      <>
                        {reasons.map((entry) => (
                          <ComboboxChip key={entry.id} className="h-7 gap-2 text-body-compact">
                            {label(entry.id)}
                            {/* Where it came from is a second fact, so it stands apart. */}
                            {entry.fromAttendance ? (
                              <>
                                <span aria-hidden className="h-3 w-px shrink-0 bg-border" />
                                <span className="font-normal text-muted-foreground">
                                  {t("hearingBusiness_fromAttendance")}
                                </span>
                              </>
                            ) : null}
                          </ComboboxChip>
                        ))}
                        <ComboboxChipsInput
                          id={`${id}-reasons`}
                          aria-invalid={reasonsRefused > 0 || undefined}
                          placeholder={
                            reasons.length ? undefined : t("hearingBusiness_chooseReasons")
                          }
                        />
                      </>
                    )}
                  </ComboboxValue>
                </ComboboxChips>
                <ComboboxContent anchor={anchor}>
                  <ComboboxEmpty>{t("hearingBusiness_noReasonMatches")}</ComboboxEmpty>
                  <ComboboxList>
                    {(reason: NoBusinessReason) => (
                      <ComboboxItem key={reason} value={reason}>
                        {label(reason)}
                      </ComboboxItem>
                    )}
                  </ComboboxList>
                </ComboboxContent>
              </Combobox>
            </StatusFieldControl>
            {reasonsRefused > 0 ? (
              <StatusFieldError attempt={reasonsRefused}>
                {t("hearingBusiness_chooseAtLeastOneReason")}
              </StatusFieldError>
            ) : null}
          </Field>

          <Field data-invalid={detailsRefused > 0 || undefined}>
            <Label htmlFor={`${id}-details`} className="text-body-compact font-medium">
              {t("hearingBusiness_details")}
              {needsDetails ? null : (
                <span className="font-normal text-muted-foreground">
                  {t("hearingBusiness_optional")}
                </span>
              )}
            </Label>
            <StatusFieldControl attempt={detailsRefused}>
              <Textarea
                id={`${id}-details`}
                rows={2}
                value={business.details ?? ""}
                aria-required={needsDetails || undefined}
                aria-invalid={detailsRefused > 0 || undefined}
                onChange={(event) => onChange({ ...business, details: event.target.value })}
              />
            </StatusFieldControl>
            {detailsRefused > 0 ? (
              <StatusFieldError attempt={detailsRefused}>
                {t("hearingBusiness_sayWhatOtherIs")}
              </StatusFieldError>
            ) : null}
          </Field>
        </div>
      ) : null}
    </OrderDataRow>
  );
}
