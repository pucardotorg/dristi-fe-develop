"use client";

import { PlugZapIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { notify } from "@/components/feedback";
import { useTaskAct } from "@/components/tasks/task-act-layer";
import { getRepository } from "@/lib/advocate/data";
import type { HomeTask } from "@/lib/advocate/types";
import { isNotIntegratedError } from "@/lib/data/source";
import { ACTIONABLE } from "@/lib/tasks/permissions";
import { useTasks } from "@/lib/tasks/store";

/**
 * A Home to-do's button opens what the same task opens in Take action: the payment window,
 * Submit documents, the signing step or the request (owner, 2026-12-23; it used to tick the
 * row off at once). `isDone` answers from the tasks store, so a row leaves only once its
 * window, or the signing page, has really finished it.
 */
export function useOpenHomeTask() {
  const tr = useTranslations();
  const { tasks, refresh } = useTasks();
  const { run, layer } = useTaskAct();

  async function open(home: HomeTask) {
    try {
      const found = await getRepository().openHomeTask(home.id);
      if (!found) throw new Error(`No Home to-do ${home.id}`);
      // The window reads the task's case from the store, so the store holds it first.
      await refresh();
      run(found.task, found.case);
    } catch (error) {
      if (isNotIntegratedError(error))
        notify.neutral(tr("dashboardHome_taskNotConnected"), { icon: PlugZapIcon });
      else notify.error(tr("dashboardHome_taskNotOpened"));
    }
  }

  const isDone = (home: HomeTask): boolean => {
    const task = home.taskId ? tasks.find((t) => t.id === home.taskId) : undefined;
    return !!task && !ACTIONABLE.has(task.status);
  };

  return { open, isDone, layer };
}
