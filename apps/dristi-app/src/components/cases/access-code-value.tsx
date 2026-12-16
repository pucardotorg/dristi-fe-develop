"use client";

import { useState } from "react";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { useCaseReader } from "@/components/cases/case-reader";
import { Identifier } from "@/components/chrome/identifier";
import { useProfile } from "@/components/shell/profile";
import { Button } from "@/components/ui/button";
import { canSeeAccessCode, maskAccessCode } from "@/lib/cases/access-code";
import type { CaseRecord } from "@/lib/cases/types";
import { viewerAccess } from "@/lib/cases/viewer";

/**
 * The case's access code if the person reading may see it, else nothing: the
 * case page and the case peek ask the same question (lead designer, Dec 7).
 */
export function useVisibleAccessCode(record: CaseRecord): string | undefined {
  const reader = useCaseReader();
  const { profileRole } = useProfile();
  if (!record.accessCode) return undefined;
  const allowed = canSeeAccessCode({
    reader,
    profile: profileRole,
    access: viewerAccess(record).kind,
  });
  return allowed ? record.accessCode : undefined;
}

/**
 * The access code, hidden until asked for (lead designer, Dec 7). Shown, it is
 * an identifier like the case number: clicking it copies it. The eye is a
 * toggle, so its name stays put and `aria-pressed` says which way it is. Its
 * button takes less height than the line it sits on (`-my-3`), at 32px or at
 * the 40px the peek's phone drawer gives every button, so no row grows. It
 * lines its glyph up with the row's right edge (`-mr-2`) and reaches 40px to
 * the touch through its `after:` inset (DS touch targets).
 */
export function AccessCodeValue({ code }: { code: string }) {
  const t = useTranslations();
  const [shown, setShown] = useState(false);
  return (
    <span className="inline-flex items-center gap-1">
      {shown ? (
        <Identifier value={code} label={t("accessCodeValue_theAccessCode")} />
      ) : (
        <span className="font-mono tabular-nums">
          <span aria-hidden>{maskAccessCode(code)}</span>
          <span className="sr-only">{t("accessCodeValue_hidden")}</span>
        </span>
      )}
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label={t("accessCodeValue_showTheAccessCode")}
        aria-pressed={shown}
        onClick={() => setShown((value) => !value)}
        className="relative -my-3 -mr-2 text-muted-foreground after:absolute after:-inset-1"
      >
        {shown ? (
          <EyeOffIcon aria-hidden className="size-4" />
        ) : (
          <EyeIcon aria-hidden className="size-4" />
        )}
      </Button>
    </span>
  );
}
