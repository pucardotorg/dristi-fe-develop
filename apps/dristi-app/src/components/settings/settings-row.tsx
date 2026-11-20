import * as React from "react";

import { cn } from "@/lib/utils";

type SettingsRowProps = {
  label: string;
  /** The current value: text, a list, or a control that changes it in place. */
  children: React.ReactNode;
  /** One line under the value: where it comes from, or what it is used for. */
  description?: string;
  /** What changes it, when that opens elsewhere: a button or a link. */
  action?: React.ReactNode;
  /** A value of several lines (a list) keeps its label level with its first line. */
  alignTop?: boolean;
};

/**
 * One setting: its name, its current value and what changes it. The name sits beside the
 * value from `sm` and above it below that, so a phone never scrolls sideways.
 */
export function SettingsRow({ label, children, description, action, alignTop }: SettingsRowProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1.5 py-4 first:pt-0 last:pb-0 sm:flex-row sm:gap-6",
        alignTop ? "sm:items-start" : "sm:items-center",
      )}
    >
      <div
        className={cn(
          "text-body-compact text-muted-foreground sm:w-44 sm:shrink-0",
          /* Level with the value's first line, which is set a size larger. */
          alignTop && "sm:pt-0.5",
        )}
      >
        {label}
      </div>
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="text-body wrap-break-word">{children}</div>
          {description ? (
            <p className="text-caption text-pretty text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
      </div>
    </div>
  );
}
