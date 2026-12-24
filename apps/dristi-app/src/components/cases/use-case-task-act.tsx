"use client";

import { useCallback, useMemo, useState } from "react";

import { SubmitDocumentsDialog } from "@/components/cases/submit-documents-form";
import { notify } from "@/components/feedback";
import {
  documentTitleOf,
  documentTypeOf,
  TaskCaseLine,
  TaskPaymentDialog,
} from "@/components/tasks/act/task-flows";
import type { CaseTask } from "@/lib/cases/peek";
import { settleCaseTask } from "@/lib/cases/settled-tasks";
import { partiesLabel, type CaseRecord } from "@/lib/cases/types";
import { useTasks } from "@/lib/tasks/store";
import { recordPayment } from "@/lib/tasks/transitions";
import type { Case, Task } from "@/lib/tasks/types";

/**
 * Act on a case's own task over the page it is listed on (design critique, Dec 24):
 * the buttons used to open a tab of the case where the task was nowhere to be seen.
 * A fee opens the payment window and a document opens Submit documents, the windows a
 * Take action task opens, so the page under them never changes.
 *
 * `run(task)` opens the window; render `layer` once beside the list.
 */
export function useCaseTaskAct(record: CaseRecord, now: number) {
  const [acting, setActing] = useState<CaseTask | null>(null);
  const [open, setOpen] = useState(false);

  const run = useCallback((task: CaseTask) => {
    setActing(task);
    setOpen(true);
  }, []);

  const layer = acting ? (
    <CaseTaskWindow
      key={acting.id}
      record={record}
      acting={acting}
      now={now}
      open={open}
      onOpenChange={setOpen}
    />
  ) : null;

  return { run, layer };
}

/** Mounted once a task is opened: the court reads the same case page without the tasks
 *  store this needs, and never opens one. */
function CaseTaskWindow({
  record,
  acting,
  now,
  open,
  onOpenChange,
}: {
  record: CaseRecord;
  acting: CaseTask;
  now: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { user, people, online } = useTasks();
  const kase = useMemo<Case>(
    () => ({
      id: record.id,
      stNumber: record.caseNumber,
      cnr: "",
      parties: partiesLabel(record),
      caseType: record.caseType,
      court: record.court,
      stage: record.stage,
      signatories: [user.id],
      advocates: [user.id],
    }),
    [record, user.id],
  );

  if (acting.kind === "pay") {
    const task: Task = {
      id: acting.id,
      caseId: record.id,
      kind: "pay",
      title: acting.title,
      why: { event: "", at: "" },
      whatToDo: "",
      amountPaise: acting.fee?.amountPaise,
      feeHead: acting.fee?.head,
      dueAt: acting.dueOn,
      dueKind: "court-set",
      isBlocking: false,
      createdAt: acting.markedOn ?? "",
      systemObservable: true,
      status: "open",
      history: [],
    };
    return (
      <TaskPaymentDialog
        open={open}
        onOpenChange={onOpenChange}
        now={now}
        settle={async (outcome) => recordPayment(task, { actor: user, kase, people }, outcome)}
        ctx={{
          task,
          kase,
          user,
          people,
          online,
          signatory: true,
          finish: (message) => {
            onOpenChange(false);
            settleCaseTask(acting.id);
            if (message) notify.success(message);
          },
        }}
      />
    );
  }

  return (
    <SubmitDocumentsDialog
      open={open}
      onOpenChange={onOpenChange}
      caseId={record.id}
      caseLine={<TaskCaseLine kase={kase} />}
      initial={{ type: documentTypeOf(acting), title: documentTitleOf(acting) }}
      onSubmitted={(status) => {
        // Left to sign later, or sent to a signer, it is not with the court yet.
        if (status === "submitted") settleCaseTask(acting.id);
      }}
    />
  );
}
