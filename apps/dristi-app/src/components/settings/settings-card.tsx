import * as React from "react";

import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type SettingsCardProps = {
  /** A heading inside the card, for a section that holds more than one card. */
  title?: string;
  children: React.ReactNode;
  /**
   * What acts on the whole card. Every card puts it in the same place: at its foot on the
   * right, under a hairline (owner, 2026-11-25).
   */
  action?: React.ReactNode;
  /** A fact about the whole card, such as who holds it, at its foot on the left. */
  note?: React.ReactNode;
  /**
   * Grow to the section's full height, for a card whose list is empty: the empty state
   * fills the space instead of leaving a short card over blank page (owner, 2026-11-25).
   */
  fill?: boolean;
};

/** A card of `SettingsRow`s, divided by hairlines. Shared by every persona's Settings. */
export function SettingsCard({ title, children, action, note, fill }: SettingsCardProps) {
  return (
    <Card variant="raised" className={fill ? "flex-1" : undefined}>
      {title ? (
        <h3 className="px-(--card-spacing) text-body font-semibold text-pretty">{title}</h3>
      ) : null}
      <CardContent className={cn("flex flex-col divide-y divide-hairline", fill && "flex-1")}>
        {children}
      </CardContent>
      {action || note ? (
        /* `empty:hidden`: an action with nothing to offer right now (a request waiting)
           renders only its closed dialog, which leaves no row behind. */
        <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-3 border-t border-hairline px-(--card-spacing) pt-(--card-spacing) empty:hidden">
          {note ? (
            <span className="mr-auto flex items-center gap-1.5 text-caption text-muted-foreground">
              {note}
            </span>
          ) : null}
          {action}
        </div>
      ) : null}
    </Card>
  );
}
