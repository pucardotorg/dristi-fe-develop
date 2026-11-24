import * as React from "react";

type SettingsControlRowProps = {
  title: string;
  /** A short fact under the title: a count, or where the setting applies. */
  description?: React.ReactNode;
  /** The control that changes it in place, or a button that opens where it changes. */
  children: React.ReactNode;
};

/**
 * A setting changed in place: its name on the left, the control on the right. A control
 * too wide to sit beside the name (a full-width select on a phone) wraps under it, so a
 * phone never scrolls sideways; a switch or a button stays on the right.
 */
export function SettingsControlRow({ title, description, children }: SettingsControlRowProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4 first:pt-0 last:pb-0">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-body-compact font-medium text-pretty">{title}</span>
        {description ? (
          <span className="text-caption font-normal text-pretty text-muted-foreground">
            {description}
          </span>
        ) : null}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}
