"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { CaseTypeLine } from "@/components/cases/case-type-line";
import { useShowsCaseType } from "@/components/cases/use-case-type-label";
import { ChromeDialogContent } from "@/components/chrome/app-chrome";
import { RESOLVE_IN_PLACE } from "@/components/chrome/motion";
import { StatusLine } from "@/components/feedback";
import { ProcessOutcome } from "@/components/process/process-outcome";
import {
  SignStepBody,
  useSignGo,
  useSignStepCopy,
  useSignSteps,
} from "@/components/process/process-sign-steps";
import { useActQuestion, type ProcessSay } from "@/components/process/use-act-copy";
import { ProcessFactsRail, ProcessPaperPane } from "@/components/process/process-viewer";
import {
  markAllAct,
  ProcessReturnsForm,
  returnsToRecord,
  startReturns,
  useReturnsTally,
  type ReturnsState,
} from "@/components/process/process-returns";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { MessageKey } from "@/i18n/messages";
import { downloadProcesses } from "@/lib/process/document";
import {
  actOn,
  canSign,
  processChannelLabel,
  processTitle,
  type ProcessActKind,
  type ProcessSeat,
} from "@/lib/process/process";
import type { CourtProcess, ProcessReturn } from "@/lib/process/types";
import type { ReturnReasonsLoad } from "@/lib/process/use-processes";
import { cn } from "@/lib/utils";

/** How the dialog opens: on a row's paper, or on the return form. */
export type ProcessDialogStart =
  { mode: "view"; ids: string[]; current: string } | { mode: "returns"; ids: string[] };

type ViewStage = {
  mode: "view";
  ids: string[];
  current: string;
  zoom: number;
  full: boolean;
};

type Stage =
  | ViewStage
  | { mode: "returns"; state: ReturnsState; failed: boolean }
  | {
      mode: "confirm";
      kind: Exclude<ProcessActKind, "record">;
      targets: CourtProcess[];
      prev: ViewStage;
    }
  /* What the act did: the window turns into its result (feedback-states §3). */
  | { mode: "outcome"; say: ProcessSay };

/** The viewer's primary button: what it acts on, said. */
const ACT_LABEL: Record<Exclude<ProcessActKind, "sign" | "record">, MessageKey> = {
  receive: "processAct_receiveGo",
  post: "processAct_postGo",
  hand: "processAct_handGo",
  publish: "processAct_publishGo",
  send: "processAct_sendGo",
  resend: "processAct_resendGo",
};

/**
 * One modal for everything a row opens: the document viewer, the return form, and the
 * plain confirmation of an act taken from the viewer. They replace each other in place —
 * never a dialog on a dialog — and Full view widens this same window.
 */
export function ProcessDialog({
  start,
  rows,
  reasons,
  seat,
  today,
  onClose,
  onAct,
  onRecord,
  onDownloaded,
  onReturnFocus,
}: {
  start: ProcessDialogStart | null;
  rows: CourtProcess[];
  reasons: ReturnReasonsLoad;
  seat: ProcessSeat;
  today: string;
  onClose: () => void;
  onAct: (kind: ProcessActKind, targets: CourtProcess[]) => Promise<ProcessSay>;
  onRecord: (entries: ProcessReturn[]) => Promise<ProcessSay>;
  onDownloaded: (process: CourtProcess) => void;
  onReturnFocus: () => void;
}) {
  const t = useTranslations();
  const [stage, setStage] = React.useState<Stage | null>(null);
  const [opened, setOpened] = React.useState<ProcessDialogStart | null>(null);

  /* A new start replaces whatever was showing. */
  if (start !== opened) {
    setOpened(start);
    setStage(
      start === null
        ? null
        : start.mode === "view"
          ? { mode: "view", ids: start.ids, current: start.current, zoom: 1, full: false }
          : { mode: "returns", state: startReturns(start.ids, today), failed: false },
    );
  }

  return (
    <Dialog
      open={start !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {stage ? (
        <ChromeDialogContent
          pinned
          showCloseButton={stage.mode !== "confirm" && stage.mode !== "outcome"}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            onReturnFocus();
          }}
          className={cn(
            stage.mode === "confirm" || stage.mode === "outcome"
              ? "sm:max-w-md"
              : stage.mode === "returns"
                ? "sm:max-w-3xl"
                : stage.full
                  ? "sm:max-w-7xl"
                  : "sm:max-w-5xl",
          )}
        >
          {stage.mode === "view" ? (
            <ViewBody
              stage={stage}
              rows={rows}
              seat={seat}
              today={today}
              onStage={setStage}
              onClose={onClose}
              onDownloaded={onDownloaded}
            />
          ) : stage.mode === "returns" ? (
            <ReturnsBody
              stage={stage}
              rows={rows}
              reasons={reasons}
              onStage={setStage}
              onClose={onClose}
              onRecord={async (entries) => {
                try {
                  setStage({ mode: "outcome", say: await onRecord(entries) });
                } catch {
                  setStage({ ...stage, failed: true });
                }
              }}
            />
          ) : stage.mode === "confirm" ? (
            <ConfirmBody
              stage={stage}
              seat={seat}
              onBack={() => setStage(stage.prev)}
              onGo={async () =>
                setStage({ mode: "outcome", say: await onAct(stage.kind, stage.targets) })
              }
            />
          ) : (
            <>
              <ProcessOutcome say={stage.say} titleFrom="dialog" className="border-b-0" />
              <DialogFooter>
                <Button autoFocus onClick={onClose}>
                  {t("processConfirm_done")}
                </Button>
              </DialogFooter>
            </>
          )}
        </ChromeDialogContent>
      ) : null}
    </Dialog>
  );
}

function ViewBody({
  stage,
  rows,
  seat,
  today,
  onStage,
  onClose,
  onDownloaded,
}: {
  stage: ViewStage;
  rows: CourtProcess[];
  seat: ProcessSeat;
  today: string;
  onStage: (stage: Stage) => void;
  onClose: () => void;
  onDownloaded: (process: CourtProcess) => void;
}) {
  const t = useTranslations();
  const typeShown = useShowsCaseType();
  const group = stage.ids
    .map((id) => rows.find((process) => process.id === id))
    .filter((process): process is CourtProcess => Boolean(process));
  const process = group.find((entry) => entry.id === stage.current) ?? group[0];
  if (!process) return null;
  const act = actOn(seat, process);
  const signable = group.filter((entry) => canSign(seat, entry));
  const actLabel =
    act === null
      ? ""
      : act === "sign"
        ? signable.length > 1
          ? t("processViewer_signScoped", {
              count: signable.length,
              channels: signable.map((entry) => t(processChannelLabel(entry.channel))).join(", "),
            })
          : t("processAct_signGo")
        : act === "record"
          ? t("processViewer_recordReturn")
          : t(ACT_LABEL[act]);

  function takeAct() {
    if (!act) return;
    if (act === "record") {
      onStage({ mode: "returns", state: startReturns([process.id], today), failed: false });
      return;
    }
    onStage({
      mode: "confirm",
      kind: act,
      targets: act === "sign" && signable.length > 1 ? signable : [process],
      prev: stage,
    });
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-title-s font-semibold">{t(processTitle(process))}</DialogTitle>
        <DialogDescription className="text-body-compact">
          {process.caseName}
          {/* The type and the number stand on a line of their own, as on an application
              (owner, 2026-12-29). */}
          {typeShown ? (
            <CaseTypeLine record={process} className="mt-1" typeClassName="text-body-compact">
              <span className="font-mono">{process.caseNumber}</span>
            </CaseTypeLine>
          ) : (
            <>
              {" · "}
              <span className="font-mono">{process.caseNumber}</span>
            </>
          )}
        </DialogDescription>
      </DialogHeader>
      <DialogBody className="grid content-start gap-6 md:grid-cols-[minmax(0,1fr)_20rem] md:content-stretch">
        <ProcessPaperPane
          process={process}
          group={group.length > 1 ? group : null}
          zoom={stage.zoom}
          full={stage.full}
          onSwitch={(id) => onStage({ ...stage, current: id })}
          onZoom={(zoom) => onStage({ ...stage, zoom })}
          onToggleFull={() => onStage({ ...stage, full: !stage.full })}
          onDownload={() => {
            downloadProcesses([process]);
            onDownloaded(process);
          }}
        />
        <ProcessFactsRail process={process} today={today} />
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" autoFocus={act === null} onClick={onClose}>
          {t("processViewer_close")}
        </Button>
        {act ? (
          <Button autoFocus onClick={takeAct}>
            {actLabel}
          </Button>
        ) : null}
      </DialogFooter>
    </>
  );
}

function ReturnsBody({
  stage,
  rows,
  reasons,
  onStage,
  onClose,
  onRecord,
}: {
  stage: { mode: "returns"; state: ReturnsState; failed: boolean };
  rows: CourtProcess[];
  reasons: ReturnReasonsLoad;
  onStage: (stage: Stage) => void;
  onClose: () => void;
  onRecord: (entries: ProcessReturn[]) => Promise<void>;
}) {
  const t = useTranslations();
  const tally = useReturnsTally();
  const [saving, setSaving] = React.useState(false);
  const list = stage.state.ids
    .map((id) => rows.find((process) => process.id === id))
    .filter((process): process is CourtProcess => Boolean(process));
  const entries = returnsToRecord(stage.state);
  const count = list.length;
  const summary = tally(list, stage.state);
  const markAll = markAllAct(list, stage.state);

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-title-s font-semibold">
          {count === 1 ? t("processReturns_titleOne") : t("processReturns_titleMany", { count })}
        </DialogTitle>
      </DialogHeader>
      <DialogBody className="flex flex-col gap-4">
        {stage.failed ? <StatusLine tone="error">{t("processReturns_failed")}</StatusLine> : null}
        <ProcessReturnsForm
          list={list}
          reasons={reasons}
          state={stage.state}
          onChange={(state) => onStage({ ...stage, state, failed: false })}
        />
      </DialogBody>
      <DialogFooter className="sm:items-center">
        {summary ? (
          /* What is left, and the one act that clears it, side by side. Read before the
             buttons on a phone, where the footer stacks in reverse. */
          <div className="order-last flex flex-wrap items-center gap-x-2 sm:order-first sm:mr-auto">
            <p aria-live="polite" className="text-body-compact text-muted-foreground tabular-nums">
              {summary}
            </p>
            {markAll ? (
              <Button
                type="button"
                variant="ghost"
                className="max-sm:-ml-4"
                onClick={() => onStage({ ...stage, state: markAll.apply(), failed: false })}
              >
                {t(markAll.label)}
              </Button>
            ) : null}
          </div>
        ) : null}
        <Button variant="outline" onClick={onClose}>
          {t("processReturns_cancel")}
        </Button>
        <Button
          disabled={entries === null || saving}
          onClick={async () => {
            if (!entries) return;
            setSaving(true);
            await onRecord(entries);
            setSaving(false);
          }}
        >
          {count === 1 ? t("processReturns_recordOne") : t("processReturns_recordMany", { count })}
        </Button>
      </DialogFooter>
    </>
  );
}

function ConfirmBody({
  stage,
  seat,
  onBack,
  onGo,
}: {
  stage: { kind: Exclude<ProcessActKind, "record">; targets: CourtProcess[] };
  seat: ProcessSeat;
  onBack: () => void;
  onGo: () => Promise<void>;
}) {
  const t = useTranslations();
  const ask = useActQuestion();
  const [working, setWorking] = React.useState(false);
  /* Signing goes on from the question to the e-sign before the act runs. */
  const [signing, setSigning] = React.useState(false);
  const steps = useSignSteps(stage.targets.length);
  const copyOf = useSignStepCopy();
  const goOf = useSignGo();
  const id = React.useId();
  const question = ask(stage.kind, stage.targets, seat);

  async function run() {
    setWorking(true);
    await onGo();
  }

  if (signing) {
    const copy = copyOf(steps.step, question.title);
    const go = goOf(steps.step);
    return (
      <>
        <DialogHeader className={RESOLVE_IN_PLACE}>
          <DialogTitle>{copy.title}</DialogTitle>
          {copy.line ? (
            <DialogDescription className="text-body">{copy.line}</DialogDescription>
          ) : null}
        </DialogHeader>
        <DialogBody>
          <SignStepBody steps={steps} id={id} />
        </DialogBody>
        <DialogFooter>
          <Button
            variant="outline"
            disabled={working}
            onClick={() =>
              /* Back steps out of an instrument to the choice, where there was one. */
              steps.step !== "method" && stage.targets.length === 1
                ? steps.setStep("method")
                : setSigning(false)
            }
          >
            {t("processConfirm_back")}
          </Button>
          {go ? (
            <Button autoFocus disabled={!steps.ready || working} onClick={() => void run()}>
              {go}
            </Button>
          ) : null}
        </DialogFooter>
      </>
    );
  }

  return (
    <>
      <DialogHeader className={RESOLVE_IN_PLACE}>
        <DialogTitle>{question.title}</DialogTitle>
        <DialogDescription className="text-body">{question.line}</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button variant="outline" autoFocus disabled={working} onClick={onBack}>
          {t("processConfirm_back")}
        </Button>
        <Button
          disabled={working}
          onClick={() => (stage.kind === "sign" ? setSigning(true) : void run())}
        >
          {question.go}
        </Button>
      </DialogFooter>
    </>
  );
}
