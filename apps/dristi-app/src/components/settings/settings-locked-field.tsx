import * as React from "react";
import { LockIcon } from "lucide-react";

import { Field, FieldDescription, FieldTitle } from "@/components/ui/field";

type SettingsLockedFieldProps = {
  label: string;
  value: React.ReactNode;
  /** Why it is locked, under the box. */
  note: string;
};

/**
 * A value shown among a form's fields that cannot be changed there, such as the mobile
 * number the account signs in with. Not an input: a read-only input still took focus and
 * a ring, and read as editable (owner, 2026-11-25). It keeps a field's box so it lines up
 * with the inputs around it, on the muted fill with a lock.
 */
export function SettingsLockedField({ label, value, note }: SettingsLockedFieldProps) {
  const titleId = React.useId();
  return (
    <Field>
      <FieldTitle id={titleId}>{label}</FieldTitle>
      <div
        role="group"
        aria-labelledby={titleId}
        className="flex h-10 w-full min-w-0 cursor-default items-center gap-2 rounded-lg border border-input bg-muted px-3 text-body md:text-body-compact"
      >
        <span className="min-w-0 flex-1 truncate tabular-nums">{value}</span>
        <LockIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      </div>
      <FieldDescription>{note}</FieldDescription>
    </Field>
  );
}
