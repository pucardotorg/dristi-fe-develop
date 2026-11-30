import * as React from "react";

import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * The open section's name, for the card that carries it in its header. The screen keeps
 * a hidden `h2` of the same words for screen readers and for focus, so the visible copy
 * inside the card is not announced a second time.
 */
export const SettingsSectionTitleContext = React.createContext<string | null>(null);

type SettingsCardProps = {
  /** A heading inside the card, for a section that holds more than one card. */
  title?: string;
  /**
   * Carry the section's name in this card's header (owner, 2026-11-28): the section is one
   * object, its name, details and action together, instead of a heading floating above a
   * card. Set on a section's first card.
   */
  sectionTitle?: boolean;
  children: React.ReactNode;
  /**
   * What acts on the whole card: in its bottom-right corner, under the last row, with no
   * band of its own (owner, 2026-11-28). The title and any note stay in the header.
   */
  action?: React.ReactNode;
  /** A fact about the whole card, such as who holds it: under the title. */
  note?: React.ReactNode;
  /**
   * The primary action of a card that holds a list (“New template”), on the right of its
   * header beside the name (owner, 30 Nov 2026). Cards of facts or settings keep `action`.
   */
  headerAction?: React.ReactNode;
  /**
   * Grow to the section's full height, for a card whose list is empty: the empty state
   * fills the space instead of leaving a short card over blank page (owner, 2026-11-25).
   */
  fill?: boolean;
};

/** A card of `SettingsRow`s, divided by hairlines. Shared by every persona's Settings. */
export function SettingsCard({
  title,
  sectionTitle,
  children,
  action,
  note,
  headerAction,
  fill,
}: SettingsCardProps) {
  const sectionName = React.useContext(SettingsSectionTitleContext);
  const shownSection = sectionTitle ? sectionName : null;
  const hasHeader = Boolean(shownSection || title || note || headerAction);
  return (
    <Card variant="raised" className={fill ? "flex-1" : undefined}>
      {hasHeader ? (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-hairline px-(--card-spacing) pb-(--card-spacing)">
          <div className="flex min-w-0 flex-col gap-1">
            {shownSection ? (
              <p aria-hidden className="text-title-s font-semibold text-pretty">
                {shownSection}
              </p>
            ) : title ? (
              <h3 className="text-body font-semibold text-pretty">{title}</h3>
            ) : null}
            {note ? (
              <span className="flex items-center gap-1.5 text-caption text-muted-foreground">
                {note}
              </span>
            ) : null}
          </div>
          {headerAction ? (
            <div className="flex shrink-0 items-center gap-2">{headerAction}</div>
          ) : null}
        </div>
      ) : null}
      <CardContent className={cn("flex flex-col divide-y divide-hairline", fill && "flex-1")}>
        {children}
      </CardContent>
      {action ? (
        /* `empty:hidden`: an action with nothing to offer right now (a request waiting)
           renders only its closed dialog, which leaves no gap behind. */
        <div className="flex flex-wrap items-center justify-end gap-2 px-(--card-spacing) empty:hidden">
          {action}
        </div>
      ) : null}
    </Card>
  );
}
