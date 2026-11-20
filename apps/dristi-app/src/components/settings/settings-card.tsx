import * as React from "react";

import { Card, CardContent } from "@/components/ui/card";

type SettingsCardProps = {
  /** A heading inside the card, for a section that holds more than one card. */
  title?: string;
  children: React.ReactNode;
  /** What acts on the whole card rather than one row, under a hairline. */
  footer?: React.ReactNode;
};

/** A card of `SettingsRow`s, divided by hairlines. Shared by every persona's Settings. */
export function SettingsCard({ title, children, footer }: SettingsCardProps) {
  return (
    <Card variant="raised">
      {title ? (
        <h3 className="px-(--card-spacing) text-body font-semibold text-pretty">{title}</h3>
      ) : null}
      <CardContent className="flex flex-col divide-y divide-hairline">{children}</CardContent>
      {footer ? (
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-hairline px-(--card-spacing) pt-(--card-spacing)">
          {footer}
        </div>
      ) : null}
    </Card>
  );
}
