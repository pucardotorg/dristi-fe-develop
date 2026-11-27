"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { ChromeAlertDialogContent } from "@/components/chrome/app-chrome";
import { useActQuestion, type ActQuestion } from "@/components/process/use-act-copy";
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
 * The product's plain confirmation for a footer act: the question, one line, Back or the
 * act. It closes on the act; the footer then says what happened (owner, 2026-10-07: "a
 * very simple modal… straight to the point").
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
  onConfirm: (kind: ProcessActKind, rows: CourtProcess[]) => void;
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
  const [confirmed, setConfirmed] = React.useState(false);

  if (pending && pending.kind !== "record" && shown?.rows !== pending.rows) {
    setShown({
      kind: pending.kind,
      rows: pending.rows,
      question: ask(pending.kind, pending.rows, seat),
    });
    setConfirmed(false);
  }

  return (
    <AlertDialog
      open={pending !== null && pending.kind !== "record"}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {shown ? (
        <ChromeAlertDialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const trigger = triggerRef.current;
            /* Back returns to the footer button; after the act it is disabled, so the
               search takes the keyboard. */
            if (!confirmed && trigger?.isConnected && !trigger.disabled) trigger.focus();
            else onReturnFocus();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>{shown.question.title}</AlertDialogTitle>
            <AlertDialogDescription className="text-body">
              {shown.question.line}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("processConfirm_back")}</AlertDialogCancel>
            <Button
              autoFocus
              onClick={() => {
                setConfirmed(true);
                onConfirm(shown.kind, shown.rows);
              }}
            >
              {shown.question.go}
            </Button>
          </AlertDialogFooter>
        </ChromeAlertDialogContent>
      ) : null}
    </AlertDialog>
  );
}
