"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { ChromeAlertDialogContent } from "@/components/chrome/app-chrome";
import { ProcessOutcome } from "@/components/process/process-outcome";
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

  if (pending && pending.kind !== "record" && shown?.rows !== pending.rows) {
    setShown({
      kind: pending.kind,
      rows: pending.rows,
      question: ask(pending.kind, pending.rows, seat),
    });
    setWorking(false);
    setResult(null);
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
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const trigger = triggerRef.current;
            /* Back returns to the footer button; after the act it is gone or disabled,
               so the search takes the keyboard. */
            if (!result && trigger?.isConnected && !trigger.disabled) trigger.focus();
            else onReturnFocus();
          }}
        >
          {result ? (
            <>
              <ProcessOutcome
                say={result}
                titleFrom="alert-dialog"
                className="-mx-6 -mt-6 -mb-4 border-b-0"
              />
              <AlertDialogFooter>
                <Button autoFocus onClick={onClose}>
                  {t("processConfirm_done")}
                </Button>
              </AlertDialogFooter>
            </>
          ) : (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>{shown.question.title}</AlertDialogTitle>
                <AlertDialogDescription className="text-body">
                  {shown.question.line}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={working}>{t("processConfirm_back")}</AlertDialogCancel>
                <Button autoFocus disabled={working} onClick={() => void go()}>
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
