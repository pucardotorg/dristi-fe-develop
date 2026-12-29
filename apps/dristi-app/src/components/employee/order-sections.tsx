"use client";

import * as React from "react";

import { CheckCheckIcon, CheckIcon, EyeIcon, MinusIcon, PencilIcon, XIcon } from "lucide-react";

import { useCausePostingWriter } from "@/components/employee/cause-posting";
import { StatusFieldControl, StatusFieldError } from "@/components/feedback";
import { OrderDatePicker } from "@/components/employee/order-item-fields";
import { PurposeField } from "@/components/employee/purpose-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SegmentedControl, SegmentedControlItem } from "@/components/ui/segmented-control";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import type { CaseTypeCode } from "@/lib/cases/case-type";
import { type CourtHearingPurposeId } from "@/lib/employee/hearings";
import type { ListingApplicationDecision } from "@/lib/employee/listing-applications";
import {
  attendanceCounts,
  type Appearance,
  type AttendanceMark,
  type NextListingChoice,
} from "@/lib/employee/order-draft";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

/*
 * The order screen's hearing sections — Attendance, Applications and Next hearing — and
 * the shapes they and the screen's header share. Drawn on the order's page and in its
 * order data (`order-editor.tsx`).
 */

export type ComposerFact = {
  label: string;
  value: string;
  identifier?: boolean;
  /** The case, on the fact that gives its number: its type stands before the number. */
  record?: { caseType?: CaseTypeCode };
};

/** The hearing's roll, when the order belongs to a hearing (`ATT-01`–`ATT-05`). */
export type ComposerAttendance = {
  appearances: Appearance[];
  marks: Readonly<Record<string, AttendanceMark | undefined>>;
  onMark: (id: string, mark: AttendanceMark | undefined) => void;
  onMarkAllPresent: () => void;
};

/** An application standing on the matter, with how it was decided (`APL-01`). */
export type ComposerApplication = {
  id: string;
  number: string;
  type: string;
  filed: string;
  decision: ListingApplicationDecision | undefined;
};

export type ComposerApplications = {
  list: ComposerApplication[];
  onDecide: (id: string, decision: ListingApplicationDecision | null) => void;
  onOpen: (id: string) => void;
};

/** Where the matter is posted to, when the order belongs to a hearing (`NXT-01`–`NXT-03`). */
export type ComposerNextHearing = {
  next: NextListingChoice;
  purpose: CourtHearingPurposeId | "";
  date: string | null;
  onChange: (change: {
    next?: NextListingChoice;
    purpose?: CourtHearingPurposeId | "";
    date?: string | null;
  }) => void;
};

/* ───────────────────────────────── the sections ────────────────────────────── */

/**
 * A section label in the order data's one panel: 14px semibold on the panel's own white,
 * no band, held at the top of the panel's scroll so nothing slides under a header
 * (design review 2026-12-10, 1.2, c11). `aside` sits at its end — a count, a reset.
 */
export function OrderDataLabel({
  id,
  children,
  aside,
}: {
  id: string;
  children: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <div className="sticky top-0 z-10 -mx-4 flex min-h-12 items-center justify-between gap-3 bg-card px-4 md:-mx-6 md:px-6">
      <h2 id={id} className="text-body-compact font-semibold">
        {children}
      </h2>
      {aside ? <div className="flex items-center text-body-compact">{aside}</div> : null}
    </div>
  );
}

/**
 * Who the row is: the name first, the office under it. A counsel line names the
 * advocates on record, one to a line, so none is cut short; the side is asked once
 * (`ATT-01`), so they share the line's one mark.
 */
function attendanceWho(appearance: Appearance): { names: readonly string[]; role: string | null } {
  const names =
    appearance.advocates && appearance.advocates.length > 0
      ? appearance.advocates
      : [appearance.name];
  const role = appearance.role === names[0] ? null : appearance.role;
  return { names, role };
}

/**
 * The hearing's roll on the order (`ATT-01`–`ATT-05`): a line per person — the name
 * taking the roll's width, the office under it, never shortened — with Present, Absent
 * and Not required (design review 2026-12-10, c4, c5). Once everyone has a mark it folds
 * to one line ("6 present, 1 absent") with Edit, so the text comes up under it; Done
 * folds it again after an edit.
 */
export function AttendanceSection({
  attendance,
  disabled,
  attempt = 0,
}: {
  attendance: ComposerAttendance;
  disabled: boolean;
  /**
   * Send for signing refused while the roll is incomplete (`ATT-04`, `useRefusal`): the
   * roll takes focus on its first unmarked line and says what is missing.
   */
  attempt?: number;
}) {
  const t = useTranslations();
  const [editing, setEditing] = React.useState(false);
  const { appearances, marks } = attendance;
  const allMarked = appearances.length > 0 && appearances.every((entry) => marks[entry.id]);
  const folded = allMarked && !editing;
  const refused = attempt > 0 && !allMarked;
  const listRef = React.useRef<HTMLUListElement>(null);
  const editRef = React.useRef<HTMLButtonElement>(null);
  /* Folding removes the control that had focus (Mark all present, a last mark, Done):
     focus goes to Edit rather than dropping to the page. */
  React.useEffect(() => {
    if (folded && window.document.activeElement === window.document.body) {
      editRef.current?.focus();
    }
  }, [folded]);
  /* A refused send lands on the first person still unmarked, after the control's own
     focus has run. */
  React.useEffect(() => {
    if (attempt < 1) return;
    const first = appearances.find((entry) => !marks[entry.id]);
    if (!first) return;
    const frame = window.requestAnimationFrame(() => {
      const row = listRef.current?.querySelector<HTMLElement>(
        `[data-appearance="${CSS.escape(first.id)}"] [role=radio]`,
      );
      row?.scrollIntoView({ block: "center" });
      row?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
    // Only a new refusal moves focus; marking must not pull it away.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);
  const counts = attendanceCounts(appearances, marks);
  const summary = [
    counts.present > 0 ? t("orderSections_countPresent", { count: counts.present }) : null,
    counts.absent > 0 ? t("orderSections_countAbsent", { count: counts.absent }) : null,
    counts.notRequired > 0
      ? t("orderSections_countNotRequired", { count: counts.notRequired })
      : null,
  ]
    .filter((part): part is string => part !== null)
    .join(", ");

  return (
    <section
      id="order-attendance"
      tabIndex={-1}
      aria-labelledby="order-attendance-heading"
      className="flex min-w-0 scroll-mt-40 flex-col gap-3 outline-none"
    >
      <div className="-my-1 flex min-h-10 flex-wrap items-center justify-between gap-x-3">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
          <h2 id="order-attendance-heading" className="text-body-compact font-semibold">
            {t("orderSections_attendance")}
          </h2>
          {folded ? (
            <p className="text-body-compact tabular-nums text-muted-foreground">{summary}</p>
          ) : null}
        </div>
        {disabled ? null : (
          <div className="-mr-3 flex items-center gap-1">
            {folded ? (
              <Button
                ref={editRef}
                type="button"
                variant="ghost"
                aria-label={t("orderSections_editAttendance")}
                onClick={() => setEditing(true)}
              >
                <PencilIcon data-icon="inline-start" aria-hidden />
                {t("orderSections_edit")}
              </Button>
            ) : (
              <>
                <Button type="button" variant="ghost" onClick={attendance.onMarkAllPresent}>
                  <CheckCheckIcon data-icon="inline-start" aria-hidden />
                  {t("orderSections_markAllPresent")}
                </Button>
                {editing && allMarked ? (
                  <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
                    {t("orderSections_done")}
                  </Button>
                ) : null}
              </>
            )}
          </div>
        )}
      </div>
      {refused ? (
        <StatusFieldError attempt={attempt}>
          {t("orderSections_markAttendanceBeforeSending")}
        </StatusFieldError>
      ) : null}
      {folded ? null : (
        /* A container, so every row changes shape together at the list's width — never
           one row wrapping because its name happens to be long. */
        <ul
          ref={listRef}
          className={cn(
            /* Hairlines between people, no box around them: the roll is part of the page,
               not a card on it. */
            "@container flex min-w-0 flex-col divide-y divide-hairline border-y",
            refused ? "border-destructive" : "border-hairline",
          )}
        >
          {appearances.map((appearance) => {
            const mark = marks[appearance.id];
            const who = attendanceWho(appearance);
            const full = who.role ? `${who.names.join(", ")}, ${who.role}` : who.names.join(", ");
            return (
              <li
                key={appearance.id}
                data-appearance={appearance.id}
                className="flex min-h-14 min-w-0 flex-col gap-2 py-2 @min-[32rem]:flex-row @min-[32rem]:items-center @min-[32rem]:gap-4"
              >
                <div className="flex min-w-0 flex-1 flex-col text-body-compact">
                  {who.names.map((name) => (
                    <span key={name} className="font-medium break-words">
                      {name}
                    </span>
                  ))}
                  {who.role ? (
                    <span className="break-words text-muted-foreground">{who.role}</span>
                  ) : null}
                </div>
                {/* One control per person: three marks in one well, one tab stop, arrows
                    between them. Pressing the chosen mark again clears it (`ATT-02`). */}
                <SegmentedControl
                  type="single"
                  size="compact"
                  aria-label={full}
                  value={mark ?? ""}
                  disabled={disabled}
                  className="shrink-0"
                  onValueChange={(next) =>
                    attendance.onMark(
                      appearance.id,
                      next === "present" || next === "absent" || next === "not-required"
                        ? next
                        : undefined,
                    )
                  }
                >
                  {(["present", "absent", "not-required"] as const).map((tone) => {
                    const Icon =
                      tone === "present" ? CheckIcon : tone === "absent" ? XIcon : MinusIcon;
                    return (
                      <SegmentedControlItem key={tone} value={tone}>
                        <span className="inline-flex items-center gap-1.5">
                          {/* The glyph takes its status ink once chosen; it drops out where
                              the roll is too narrow for three marks with it. */}
                          <Icon
                            aria-hidden
                            className={cn(
                              "hidden size-4 @min-[24rem]:block",
                              tone === "present" &&
                                "group-data-[state=on]/segment:text-success-ink",
                              tone === "absent" &&
                                "group-data-[state=on]/segment:text-destructive-ink",
                            )}
                          />
                          {tone === "present"
                            ? t("orderSections_present")
                            : tone === "absent"
                              ? t("orderSections_absent")
                              : t("orderSections_notRequired")}
                        </span>
                      </SegmentedControlItem>
                    );
                  })}
                </SegmentedControl>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function ApplicationsSection({
  applications,
  disabled,
  sticky = false,
}: {
  applications: ComposerApplications;
  disabled: boolean;
  /** A section of the order data's one panel: its label holds at the panel's top. */
  sticky?: boolean;
}) {
  const t = useTranslations();
  return (
    <section
      id="order-applications"
      tabIndex={-1}
      aria-labelledby="order-applications-heading"
      className="flex min-w-0 scroll-mt-40 flex-col gap-3 outline-none"
    >
      {sticky ? (
        <OrderDataLabel id="order-applications-heading">
          {t("orderSections_applications")}
        </OrderDataLabel>
      ) : (
        <div className="flex min-h-10 items-center">
          <h2 id="order-applications-heading" className="text-body-compact font-semibold">
            {t("orderSections_applications")}
          </h2>
        </div>
      )}
      <div className="min-w-0">
        <ul className="@container flex min-w-0 flex-col divide-y divide-hairline rounded-xl border border-hairline">
          {applications.list.map((application) => (
            <li
              key={application.id}
              id={`order-application-${application.id}`}
              tabIndex={-1}
              className="flex min-w-0 scroll-mt-40 flex-col gap-4 p-4 outline-none @min-[36rem]:flex-row @min-[36rem]:items-center @min-[36rem]:gap-6"
            >
              {/* What the application is, then where it comes from; View opens it. In a
                  narrow column the decision sits under it at its natural width — never a
                  full-width bar; where the list is wide (the block composer's page) it
                  runs on the same line, at the row's end. */}
              <div className="flex min-w-0 flex-1 items-start justify-between gap-3 @min-[36rem]:items-center">
                <div className="flex min-w-0 flex-col gap-1">
                  <p className="text-body-compact font-medium">{application.type}</p>
                  <p className="flex min-w-0 flex-col text-body-compact text-muted-foreground">
                    <span className="font-mono">{application.number}</span>
                    <span>{application.filed}</span>
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  className="-my-2 -mr-2 shrink-0 text-body-compact @min-[36rem]:my-0 @min-[36rem]:mr-0"
                  aria-label={t("orderSections_viewTypeNumber", {
                    type: application.type,
                    number: application.number,
                  })}
                  onClick={() => applications.onOpen(application.id)}
                >
                  <EyeIcon data-icon="inline-start" aria-hidden />
                  {t("orderSections_view")}
                </Button>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {application.decision ? (
                  <>
                    <Badge variant={application.decision === "allowed" ? "success" : "destructive"}>
                      {application.decision === "allowed"
                        ? t("orderSections_accepted")
                        : t("orderSections_rejected")}
                    </Badge>
                    {disabled ? null : (
                      <Button
                        type="button"
                        variant="ghost"
                        className="text-body-compact"
                        onClick={() => applications.onDecide(application.id, null)}
                      >
                        {t("orderSections_undo")}
                      </Button>
                    )}
                  </>
                ) : disabled ? null : (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      className="text-destructive-ink"
                      onClick={() => applications.onDecide(application.id, "dismissed")}
                    >
                      {t("orderSections_reject")}
                    </Button>
                    <Button
                      type="button"
                      variant="success"
                      onClick={() => applications.onDecide(application.id, "allowed")}
                    >
                      {t("orderSections_accept")}
                    </Button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/**
 * The next hearing as one strip pinned under the writing card (order screen v6, owner
 * 2026-11-23): its label, the date, the purpose and Not listed again, in view however long
 * the order runs. Always editable while drafting (owner, 2026-11-27): if the bench clerk
 * hasn't set it, the typist or the magistrate can. Where the reader enters it on the cause
 * list, the strip writes the same posting the cause list shows (`CausePostingProvider`).
 *
 * `invalid`: Send for signing was refused while it is unsettled; `attempt` replays the
 * refusal (`useRefusal`).
 */
export function NextHearingStrip({
  nextHearing,
  today,
  disabled,
  invalid = false,
  attempt = 0,
}: {
  nextHearing: ComposerNextHearing;
  today: string;
  disabled: boolean;
  invalid?: boolean;
  attempt?: number;
}) {
  const t = useTranslations();
  const id = "order-next";
  const shared = useCausePostingWriter();
  const listed = nextHearing.next !== "none";
  const off = disabled || !listed;
  const change = (patch: Parameters<ComposerNextHearing["onChange"]>[0]) => {
    if (!shared) return nextHearing.onChange(patch);
    shared({
      ...(patch.next !== undefined ? { next: patch.next } : {}),
      ...(patch.date !== undefined ? { nextDate: patch.date } : {}),
      ...(patch.purpose !== undefined ? { nextPurpose: patch.purpose } : {}),
    });
  };
  return (
    <section
      id="order-next-hearing"
      tabIndex={-1}
      aria-labelledby={`${id}-heading`}
      className="shrink-0 border-t border-hairline bg-card py-3 outline-none"
    >
      {/* In the page's document column, so its edges meet the text's. */}
      <div className="mx-auto flex w-full max-w-4xl min-w-0 flex-wrap items-start gap-x-3 gap-y-2 px-4 md:px-6">
        <h2
          id={`${id}-heading`}
          className="mr-1 flex min-h-10 items-center text-body-compact font-semibold whitespace-nowrap"
        >
          {t("orderSections_nextHearing")}
        </h2>
        <StatusFieldControl
          attempt={invalid ? attempt : 0}
          className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2"
        >
          {/* Short visible labels before each field, so a filled field still says what
            it holds (design review 2026-12-10, c6). */}
          <span id={`${id}-date-label`} className="text-body-compact text-muted-foreground">
            {t("orderSections_date")}
          </span>
          <div className="w-40 shrink-0">
            <OrderDatePicker
              id={`${id}-date`}
              label={null}
              value={listed ? (nextHearing.date ?? "") : ""}
              today={today}
              disabled={off}
              invalid={invalid && listed && !nextHearing.date}
              onChange={(date) => change({ date: date || null })}
            />
          </div>
          <span id={`${id}-purpose-label`} className="text-body-compact text-muted-foreground">
            {t("orderSections_purpose")}
          </span>
          {/* In a `Field`: outside one the DS input drops `aria-invalid`. */}
          <Field className="min-w-40 flex-1 basis-40">
            <PurposeField
              value={listed ? nextHearing.purpose : ""}
              disabled={off}
              invalid={invalid && listed && !nextHearing.purpose}
              placeholder="orderSections_choose"
              onChange={(purpose) => change({ purpose })}
              labelledBy={`${id}-purpose-label`}
            />
          </Field>
          <div className="flex min-h-10 shrink-0 items-center gap-2">
            <Checkbox
              id={`${id}-none`}
              checked={!listed}
              disabled={disabled}
              onCheckedChange={(checked) => change({ next: checked === true ? "none" : "list" })}
            />
            <Label
              htmlFor={`${id}-none`}
              className="cursor-pointer text-body-compact font-normal whitespace-nowrap"
            >
              {t("orderSections_notListedAgain")}
            </Label>
          </div>
        </StatusFieldControl>
        {invalid ? (
          /* Its own row under the strip: the line's reveal wrapper is the flex item. */
          <div className="basis-full">
            <StatusFieldError attempt={attempt}>
              {t("orderSections_setTheNextHearingOrTick")}
            </StatusFieldError>
          </div>
        ) : null}
      </div>
    </section>
  );
}
