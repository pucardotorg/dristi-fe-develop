"use client";

/**
 * What the signing window says when a DSC signature can't start or doesn't finish: the
 * line above the ways to sign, or the outcome that takes the window over, with its
 * buttons. Which of the two each case gets is set in `lib/esign/dsc-cases.ts`; the words
 * were picked by the owner (2026-12-29).
 */

import * as React from "react";
import Link from "next/link";
import { ClockIcon, FilePenLineIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { OutcomeHeader, StatusLine } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import {
  dscActions,
  SANDBOX_DSC_PREVIEWS,
  type DscAction,
  type DscNotice,
  type DscOutcome,
  type SandboxDscPreview,
} from "@/lib/esign/dsc-cases";
import { clockTime, nextMinute } from "@/lib/filing/dsc-signing";

type Translate = ReturnType<typeof useTranslations>;

/** Three or more things to do in order read as a numbered list; anything shorter as text. */
function Steps({ steps }: { steps: string[] }) {
  return (
    <ol className="list-decimal pl-6">
      {steps.map((step) => (
        <li key={step}>{step}</li>
      ))}
    </ol>
  );
}

/** Settings opens beside the complaint: leaving Sign would take it out of signature. */
function SettingsLink() {
  const t = useTranslations();
  return (
    <Button asChild variant="link" className="self-start px-0 underline">
      <Link href="/settings" target="_blank" rel="noopener">
        {t.rich("dscSigning_goToSettings", {
          hint: (chunks) => <span className="sr-only">{chunks}</span>,
        })}
      </Link>
    </Button>
  );
}

/** How far off the sample time in "Your last attempt is still open" is. */
const SAMPLE_WAIT_MS = 20 * 60_000;

/** A DSC that can't be used right now, said above the ways to sign. */
export function DscNoticeLine({
  notice,
  aadhaarOffered,
}: {
  notice: DscNotice;
  aadhaarOffered: boolean;
}) {
  const t = useTranslations();
  const locale = useLocale();
  /* Only the sandbox's preview shows `open`, so the time in it is a sample. Engineering
     brings the real one with the flow that can run into it. */
  const [opensAt] = React.useState(() => new Date(Date.now() + SAMPLE_WAIT_MS));
  const { title, body } = ((): { title: string; body: React.ReactNode } => {
    switch (notice) {
      case "phone":
        return { title: t("dscSigning_phoneTitle"), body: t("dscSigning_phoneBody") };
      case "link":
        return {
          title: t("dscSigning_linkTitle"),
          body: (
            <span className="flex flex-col">
              {t("dscSigning_linkBody")}
              <SettingsLink />
            </span>
          ),
        };
      case "off":
        return {
          title: t("dscSigning_offTitle"),
          body: aadhaarOffered ? t("dscSigning_offBody") : t("dscSigning_offBodyNoAadhaar"),
        };
      case "app":
        return {
          title: t("dscSigning_appTitle"),
          body: (
            <Steps
              steps={[
                t("dscSigning_appStepOpen"),
                t("dscSigning_appStepPin"),
                t("dscSigning_stepChooseAgain"),
              ]}
            />
          ),
        };
      case "browser":
        return {
          title: t("dscSigning_browserTitle"),
          body: (
            <Steps
              steps={[
                t("dscSigning_browserStepIcon"),
                t("dscSigning_browserStepAllow"),
                t("dscSigning_stepChooseAgain"),
              ]}
            />
          ),
        };
      case "setup":
        return {
          title: t("dscSigning_setupTitle"),
          body: aadhaarOffered ? t("dscSigning_setupBody") : t("dscSigning_setupBodyNoAadhaar"),
        };
      case "token":
        return {
          title: t("dscSigning_tokenTitle"),
          body: (
            <Steps
              steps={[
                t("dscSigning_tokenStepPlug"),
                t("dscSigning_tokenStepRestart"),
                t("dscSigning_stepChooseAgain"),
              ]}
            />
          ),
        };
      case "open": {
        const time = clockTime(nextMinute(opensAt), locale);
        return {
          title: t("dscSigning_openTitle"),
          body: aadhaarOffered
            ? t("dscSigning_openBody", { time })
            : t("dscSigning_openBodyNoAadhaar", { time }),
        };
      }
    }
  })();
  return (
    <StatusLine tone="warning" title={title}>
      {body}
    </StatusLine>
  );
}

function outcomeWords(t: Translate, outcome: DscOutcome): { title: string; body: string } {
  switch (outcome) {
    case "slow":
      return { title: t("dscSigning_slowTitle"), body: t("dscSigning_slowBody") };
    case "cert":
      return { title: t("dscSigning_certTitle"), body: t("dscSigning_certBody") };
    case "wrong":
      return { title: t("dscSigning_notAddedTitle"), body: t("dscSigning_wrongBody") };
    case "expired":
      return { title: t("dscSigning_notAddedTitle"), body: t("dscSigning_expiredBody") };
    case "refused":
      return { title: t("dscSigning_refusedTitle"), body: t("dscSigning_refusedBody") };
    case "verify":
      return { title: t("dscSigning_verifyTitle"), body: t("dscSigning_verifyBody") };
    case "save":
      return { title: t("dscSigning_saveTitle"), body: t("dscSigning_saveBody") };
    case "changed":
      return { title: t("dscSigning_changedTitle"), body: t("dscSigning_changedBody") };
  }
}

/** Taking too long and an edited complaint are nothing gone wrong: neutral, not red. */
const NEUTRAL_ICON = { slow: ClockIcon, changed: FilePenLineIcon } as const;

/** A DSC signature that was started and came back without being saved. */
export function DscOutcomeHeader({ outcome }: { outcome: DscOutcome }) {
  const t = useTranslations();
  const { title, body } = outcomeWords(t, outcome);
  const neutral = outcome === "slow" || outcome === "changed";
  return (
    <OutcomeHeader
      tone={neutral ? "neutral" : "error"}
      icon={neutral ? NEUTRAL_ICON[outcome] : undefined}
      titleFrom="dialog"
      focusTitle
      title={title}
      body={body}
      surface="card"
    />
  );
}

function actionLabel(t: Translate, action: DscAction): string {
  switch (action) {
    case "again":
      return t("dscSigning_tryAgain");
    case "aadhaar":
      return t("dscSigning_useAadhaarInstead");
    case "later":
      return t("signFlowDialog_illSignLater");
    case "save-again":
      return t("dscSigning_saveAgain");
    case "close-unsaved":
      return t("dscSigning_closeWithoutSaving");
    case "open-latest":
      return t("dscSigning_openLatestCopy");
  }
}

/** An outcome's buttons: the last is the main one, and leaving is always the quietest. */
export function DscOutcomeActions({
  outcome,
  aadhaarOffered,
  onAction,
}: {
  outcome: DscOutcome;
  aadhaarOffered: boolean;
  onAction: (action: DscAction) => void;
}) {
  const t = useTranslations();
  const actions = dscActions(outcome, aadhaarOffered);
  return actions.map((action, i) => {
    const main = i === actions.length - 1;
    const leaves = action === "later" || action === "close-unsaved";
    return (
      <Button
        key={action}
        type="button"
        variant={main ? "default" : leaves ? "ghost" : "outline"}
        onClick={() => onAction(action)}
      >
        {actionLabel(t, action)}
      </Button>
    );
  });
}

/** Sandbox only: choose a DSC screen to look at. */
export function SandboxDscPicker({
  value,
  onChange,
}: {
  value: SandboxDscPreview;
  onChange: (value: SandboxDscPreview) => void;
}) {
  const t = useTranslations();
  const id = React.useId();
  const labels: Record<SandboxDscPreview, string> = {
    none: t("dscSigning_sandbox_none"),
    phone: t("dscSigning_sandbox_phone"),
    link: t("dscSigning_sandbox_link"),
    off: t("dscSigning_sandbox_off"),
    first: t("dscSigning_sandbox_first"),
    app: t("dscSigning_sandbox_app"),
    browser: t("dscSigning_sandbox_browser"),
    setup: t("dscSigning_sandbox_setup"),
    long: t("dscSigning_sandbox_long"),
    token: t("dscSigning_sandbox_token"),
    slow: t("dscSigning_sandbox_slow"),
    cert: t("dscSigning_sandbox_cert"),
    wrong: t("dscSigning_sandbox_wrong"),
    expired: t("dscSigning_sandbox_expired"),
    refused: t("dscSigning_sandbox_refused"),
    verify: t("dscSigning_sandbox_verify"),
    save: t("dscSigning_sandbox_save"),
    changed: t("dscSigning_sandbox_changed"),
    open: t("dscSigning_sandbox_open"),
  };
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="text-muted-foreground">
        {t("dscSigning_sandboxPreview")}
      </Label>
      <NativeSelect
        id={id}
        className="w-full"
        value={value}
        onChange={(event) => {
          const next = SANDBOX_DSC_PREVIEWS.find((s) => s === event.target.value);
          if (next) onChange(next);
        }}
      >
        {SANDBOX_DSC_PREVIEWS.map((preview) => (
          <NativeSelectOption key={preview} value={preview}>
            {labels[preview]}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </div>
  );
}
