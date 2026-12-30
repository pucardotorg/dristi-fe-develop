"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon, CopyIcon, EyeIcon, EyeOffIcon, InfoIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { useCaseReader } from "@/components/cases/case-reader";
import { Identifier } from "@/components/chrome/identifier";
import { useCaseNumber, useCourtText } from "@/components/court/court-provider";
import { notify } from "@/components/feedback";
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
import { appUrl } from "@/lib/config";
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

/**
 * The fact's label with the info button right after it (owner, Dec 17): the
 * "i" explains the field, so it sits by its name, and the value keeps only
 * its eye.
 */
export function AccessCodeLabel({
  label,
  code,
  record,
}: {
  label: string;
  code: string;
  record: CaseRecord;
}) {
  return (
    <span className="inline-flex items-center gap-0.5">
      {label}
      <AccessCodeShareInfo code={code} record={record} />
    </span>
  );
}

/**
 * What to pass on so someone can join: the case's name and number, the code,
 * and one line on where they use them (PM, Dec 17: the code and a brief
 * instruction). Copy details puts all of it, with the join steps, on the
 * clipboard as a message ready to send. Built like the case number's history
 * popover on the same strip. A popover, not a hover tooltip, so a tap opens it
 * on a phone too.
 */
function AccessCodeShareInfo({ code, record }: { code: string; record: CaseRecord }) {
  const t = useTranslations();
  // What is copied is what is shown: the number in the selected state's terms.
  const caseNumber = useCaseNumber()(record.caseNumber);
  const courtText = useCourtText();
  const hasParties = record.parties.complainant.length > 0 && record.parties.accused.length > 0;
  const caseName = hasParties ? partiesLabel(record) : undefined;
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  /* Laid out like the invites other products copy (lead designer, Dec 17): the
     invitation first, naming the state's own product (SARAS 2.0 in Gujarat,
     DRISTI elsewhere), with the link to the product's sign-in page (the
     deployment's own address, `appUrl`), then the case's details, then how to
     join. A blank line
     between the three parts, so it reads well pasted into a chat. */
  const details = [
    caseName ? `${t("accessCodeValue_caseName")}: ${caseName}` : null,
    `${t("accessCodeValue_caseNumber")}: ${caseNumber}`,
    `${t("accessCodeValue_accessCode")}: ${code}`,
  ]
    .filter(Boolean)
    .join("\n");
  const message = [
    [
      courtText(t("accessCodeValue_messageJoinThisCase")),
      t("accessCodeValue_messageUseThisLink", { link: appUrl("/") }),
    ].join("\n"),
    details,
    t("accessCodeValue_messageHowToJoin"),
  ].join("\n\n");

  const copy = () => {
    void navigator.clipboard
      ?.writeText(message)
      .then(() => {
        setCopied(true);
        if (timer.current) window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setCopied(false), 1600);
        notify.neutral(t("accessCodeValue_detailsCopied"), { icon: CopyIcon });
      })
      .catch(() => {
        /* A refused clipboard is not worth a message: the details are on screen. */
      });
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={t("accessCodeValue_howToShare")}
          className="relative -my-3 size-6 text-muted-foreground after:absolute after:-inset-2"
        >
          <InfoIcon aria-hidden className="size-3.5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="center"
        sideOffset={8}
        collisionPadding={16}
        className="w-[calc(100vw-2rem)] gap-4 p-4 text-body-compact sm:w-80"
      >
        <PopoverHeader className="gap-1 border-b border-hairline pb-3">
          <PopoverTitle className="text-body-compact font-semibold">
            {t("accessCodeValue_letSomeoneJoinThisCase")}
          </PopoverTitle>
          <PopoverDescription className="text-caption">
            {t("accessCodeValue_sendTheseDetailsToThePerson")}
          </PopoverDescription>
        </PopoverHeader>
        <dl className="flex flex-col gap-3">
          {caseName ? (
            <div className="flex flex-col">
              <dt className="text-caption text-muted-foreground">
                {t("accessCodeValue_caseName")}
              </dt>
              <dd className="text-foreground">{caseName}</dd>
            </div>
          ) : null}
          <div className="flex flex-col">
            <dt className="text-caption text-muted-foreground">
              {t("accessCodeValue_caseNumber")}
            </dt>
            <dd className="font-mono tabular-nums text-foreground">{caseNumber}</dd>
          </div>
          <div className="flex flex-col">
            <dt className="text-caption text-muted-foreground">
              {t("accessCodeValue_accessCode")}
            </dt>
            <dd className="font-mono tabular-nums text-foreground">{code}</dd>
          </div>
        </dl>
        <Button type="button" variant="outline" size="sm" onClick={copy} className="w-full">
          {copied ? (
            <CheckIcon aria-hidden className="text-success-ink" />
          ) : (
            <CopyIcon aria-hidden />
          )}
          {copied ? t("accessCodeValue_copied") : t("accessCodeValue_copyDetails")}
        </Button>
      </PopoverContent>
    </Popover>
  );
}
