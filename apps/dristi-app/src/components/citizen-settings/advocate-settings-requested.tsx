"use client";

import { useTranslations } from "next-intl";

type AdvocateSettingsRequestedProps = {
  /** The new value sent to the court; nothing shows without one. */
  value?: string;
};

/**
 * Under a detail's current value: the value the waiting request would give it, so the
 * change reads old over new in the field it changes (owner, 9 Dec 2026).
 */
export function AdvocateSettingsRequested({ value }: AdvocateSettingsRequestedProps) {
  const t = useTranslations();
  if (!value) return null;
  return (
    <p className="mt-1 text-caption font-normal text-muted-foreground">
      {t.rich("advocateSettingsDetailsStatus_requestedValue", {
        value,
        strong: (chunks) => (
          <span className="font-medium text-foreground wrap-break-word">{chunks}</span>
        ),
      })}
    </p>
  );
}
