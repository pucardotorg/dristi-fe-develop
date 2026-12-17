"use client";

import { useState } from "react";
import { EyeIcon, EyeOffIcon, InfoIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { useCaseReader } from "@/components/cases/case-reader";
import { Identifier } from "@/components/chrome/identifier";
import { useProfile } from "@/components/shell/profile";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { canSeeAccessCode, maskAccessCode } from "@/lib/cases/access-code";
import { partiesLabel, type CaseRecord } from "@/lib/cases/types";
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
 * toggle, so its name stays put and `aria-pressed` says which way it is. Beside
 * it, the info button opens what someone needs to join with the code (owner's
 * note to the PM, Dec 17). Both buttons take less height than the line they sit
 * on (`-my-3`), at 32px or at the 40px the peek's phone drawer gives every
 * button, so no row grows. The last one lines its glyph up with the row's right
 * edge (`-mr-2`); each reaches 40px to the touch through its `after:` inset
 * (DS touch targets).
 */
export function AccessCodeValue({ code, record }: { code: string; record: CaseRecord }) {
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
        className="relative -my-3 text-muted-foreground after:absolute after:-inset-1"
      >
        {shown ? (
          <EyeOffIcon aria-hidden className="size-4" />
        ) : (
          <EyeIcon aria-hidden className="size-4" />
        )}
      </Button>
      <AccessCodeShareInfo code={code} record={record} />
    </span>
  );
}

/**
 * What to pass on so someone can join: the case's name and number, the code,
 * and the steps the join flow asks for (find the case by its number, then enter
 * the code). Built like the case number's history popover on the same strip.
 * A popover, not a hover tooltip, so a tap opens it on a phone too.
 */
function AccessCodeShareInfo({ code, record }: { code: string; record: CaseRecord }) {
  const t = useTranslations();
  const hasParties = record.parties.complainant.length > 0 && record.parties.accused.length > 0;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={t("accessCodeValue_howToShare")}
          className="relative -my-3 -mr-2 text-muted-foreground after:absolute after:-inset-1"
        >
          <InfoIcon aria-hidden className="size-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 max-w-[calc(100vw-2rem)] text-body-compact">
        <PopoverHeader className="border-b border-hairline pb-2">
          <PopoverTitle className="text-body-compact font-semibold">
            {t("accessCodeValue_shareToLetSomeoneJoin")}
          </PopoverTitle>
          <PopoverDescription className="text-caption">
            {t("accessCodeValue_theyGoToJoinACase")}
          </PopoverDescription>
        </PopoverHeader>
        <dl className="flex flex-col gap-3">
          {hasParties ? (
            <div className="flex flex-col gap-0.5">
              <dt className="text-caption text-muted-foreground">
                {t("accessCodeValue_caseName")}
              </dt>
              <dd className="text-foreground">{partiesLabel(record)}</dd>
            </div>
          ) : null}
          <div className="flex flex-col gap-0.5">
            <dt className="text-caption text-muted-foreground">
              {t("accessCodeValue_caseNumber")}
            </dt>
            <dd>
              <Identifier
                value={record.caseNumber}
                label={t("accessCodeValue_theCaseNumber")}
                className="self-start text-foreground"
              />
            </dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-caption text-muted-foreground">
              {t("accessCodeValue_accessCode")}
            </dt>
            <dd>
              <Identifier
                value={code}
                label={t("accessCodeValue_theAccessCode")}
                className="self-start text-foreground"
              />
            </dd>
          </div>
        </dl>
      </PopoverContent>
    </Popover>
  );
}
