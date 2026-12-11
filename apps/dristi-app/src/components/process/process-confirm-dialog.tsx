"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { ChromeAlertDialogContent } from "@/components/chrome/app-chrome";
import { ProcessOutcome } from "@/components/process/process-outcome";
import {
  SignStepBody,
  useSignGo,
  useSignStepCopy,
  useSignSteps,
} from "@/components/process/process-sign-steps";
import {
  useActQuestion,
  type ActQuestion,
  type ProcessSay,
} from "@/components/process/use-act-copy";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { ProcessActKind, ProcessSeat } from "@/lib/process/process";
import type { CourtProcess } from "@/lib/process/types";
import { cn } from "@/lib/utils";

/**
 * The confirmation for a footer act, and then its result in the same window: the plain
 * question (owner, 2026-10-07: "straight to the point"), Back or the act, and once the
 * act has run the alert turns into its outcome with Done — the pattern every other
 * signing flow ends on, rather than a line in the footer.
 */
export function ProcessConfirmDialog({
  pending,
  seat,
  triggerRef,
  onClose,
  onConfirm,
  onReturnFocus,
}: {
  pending: { kind: ProcessActKind; rows: CourtProcess[] } | null;
  seat: ProcessSeat;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  /** Runs the act and says what it did. */
  onConfirm: (kind: ProcessActKind, rows: CourtProcess[]) => Promise<ProcessSay>;
  onReturnFocus: () => void;
}) {
  const t = useTranslations();
  const ask = useActQuestion();
  /* Held past closing, so the words do not vanish while the dialog animates out. */
  const [shown, setShown] = React.useState<{
    kind: ProcessActKind;
    rows: CourtProcess[];
    question: ActQuestion;
  } | null>(null);
  const [working, setWorking] = React.useState(false);
  const [result, setResult] = React.useState<ProcessSay | null>(null);
  /* Signing goes on from the question to the e-sign itself before the act runs. */
  const [signing, setSigning] = React.useState(false);

  if (pending && pending.kind !== "record" && shown?.rows !== pending.rows) {
    setShown({
      kind: pending.kind,
      rows: pending.rows,
      question: ask(pending.kind, pending.rows, seat),
    });
    setWorking(false);
    setResult(null);
    setSigning(false);
  }

  async function go() {
    if (!shown || working) return;
    setWorking(true);
    const said = await onConfirm(shown.kind, shown.rows);
    setWorking(false);
    setResult(said);
  }

  return (
    <AlertDialog
      open={pending !== null && pending.kind !== "record"}
      onOpenChange={(open) => {
        /* Not while the act runs: the window is where its result lands. */
        if (!open && !working) onClose();
      }}
    >
      {shown ? (
        <ChromeAlertDialogContent
          /* The OTP's six boxes and the instrument cards need more than the alert's
             narrow default. */
          className={cn(signing && !result && "data-[size=default]:sm:max-w-md")}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const trigger = triggerRef.current;
            /* Back returns to the footer button; after the act it is gone or disabled,
               so the search takes the keyboard. */
            if (!result && trigger?.isConnected && !trigger.disabled) trigger.focus();
            else onReturnFocus();
          }}
        >
          {!result && signing && shown.kind === "sign" ? (
            <SignStage
              key={shown.rows.map((process) => process.id).join(",")}
              count={shown.rows.length}
              question={shown.question.title}
              working={working}
              onBack={() => setSigning(false)}
              onSign={() => void go()}
            />
          ) : null}
          {result ? (
            <>
              <ProcessOutcome
                say={result}
                titleFrom="alert-dialog"
                className="-mx-6 -mt-6 -mb-4 rounded-t-xl border-b-0"
              />
              <AlertDialogFooter>
                <Button autoFocus onClick={onClose}>
                  {t("processConfirm_done")}
                </Button>
              </AlertDialogFooter>
            </>
          ) : signing ? null : (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>{shown.question.title}</AlertDialogTitle>
                <AlertDialogDescription className="text-body">
                  {shown.question.line}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={working}>{t("processConfirm_back")}</AlertDialogCancel>
                <Button
                  autoFocus
                  disabled={working}
                  onClick={() => (shown.kind === "sign" ? setSigning(true) : void go())}
                >
                  {shown.question.go}
                </Button>
              </AlertDialogFooter>
            </>
          )}
        </ChromeAlertDialogContent>
      ) : null}
    </AlertDialog>
  );
}

/** The e-sign inside the alert: DSC for a selection, a choice for one process. */
function SignStage({
  count,
  question,
  working,
  onBack,
  onSign,
}: {
  count: number;
  question: string;
  working: boolean;
  onBack: () => void;
  onSign: () => void;
}) {
  const t = useTranslations();
  const steps = useSignSteps(count);
  const copyOf = useSignStepCopy();
  const goOf = useSignGo();
  const copy = copyOf(steps.step, question);
  const go = goOf(steps.step);
  const id = React.useId();
  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>{copy.title}</AlertDialogTitle>
        {copy.line ? (
          <AlertDialogDescription className="text-body">{copy.line}</AlertDialogDescription>
        ) : null}
      </AlertDialogHeader>
      <SignStepBody steps={steps} id={id} />
      <AlertDialogFooter>
        <Button
          variant="outline"
          disabled={working}
          onClick={() =>
            /* Back steps out of an instrument to the choice, where there was one. */
            steps.step !== "method" && count === 1 ? steps.setStep("method") : onBack()
          }
        >
          {t("processConfirm_back")}
        </Button>
        {go ? (
          <Button autoFocus disabled={!steps.ready || working} onClick={onSign}>
            {go}
          </Button>
        ) : null}
      </AlertDialogFooter>
    </>
  );
}
