/**
 * Every template the signed-in person has, held in memory for the screens that read them
 * synchronously (the `/` list while typing, the filing box's picker), loaded once from
 * the repository and written through to it.
 *
 * A save shows at once and is undone if the repository refuses it; `saveFailed` says so,
 * for the screen to show. Other tabs are not told: they see a change on their next load.
 */

import { isNotIntegratedError } from "@/lib/data/source";

import { getRepository } from "./data";
import type { Template } from "./types";

export type TemplatesStatus = "loading" | "ready" | "failed" | "not-connected";

export type TemplatesSnapshot = {
  status: TemplatesStatus;
  templates: readonly Template[];
  /** The last save or delete was refused and undone. */
  saveFailed: boolean;
};

const SERVER: TemplatesSnapshot = Object.freeze({
  status: "loading",
  templates: [],
  saveFailed: false,
});

let snapshot: TemplatesSnapshot = SERVER;
let started = false;
const listeners = new Set<() => void>();

function set(next: Partial<TemplatesSnapshot>): void {
  snapshot = { ...snapshot, ...next };
  for (const listener of listeners) listener();
}

/** Load, or load again after a failure. */
export function loadTemplates(): void {
  if (typeof window === "undefined") return;
  started = true;
  set({ status: "loading" });
  getRepository()
    .listTemplates()
    .then(
      (templates) => set({ status: "ready", templates }),
      (error: unknown) => set({ status: isNotIntegratedError(error) ? "not-connected" : "failed" }),
    );
}

export function subscribeToTemplates(listener: () => void): () => void {
  listeners.add(listener);
  if (!started) loadTemplates();
  return () => {
    listeners.delete(listener);
  };
}

export function readTemplates(): TemplatesSnapshot {
  return snapshot;
}

/** What the server rendered, and what hydration must agree with. */
export function serverTemplates(): TemplatesSnapshot {
  return SERVER;
}

/** Save several templates, new or changed, as one change. Resolves whether it stuck. */
export async function saveTemplates(changed: readonly Template[]): Promise<boolean> {
  const before = snapshot.templates;
  const byId = new Map(changed.map((template) => [template.id, template]));
  const kept = before.map((template) => byId.get(template.id) ?? template);
  const added = changed.filter((template) => !before.some((old) => old.id === template.id));
  set({ templates: [...kept, ...added], saveFailed: false });
  try {
    const repository = getRepository();
    await Promise.all(changed.map((template) => repository.putTemplate(template)));
    return true;
  } catch {
    set({ templates: before, saveFailed: true });
    return false;
  }
}

export function saveTemplate(template: Template): Promise<boolean> {
  return saveTemplates([template]);
}

export async function deleteTemplate(id: string): Promise<boolean> {
  const before = snapshot.templates;
  set({ templates: before.filter((template) => template.id !== id), saveFailed: false });
  try {
    await getRepository().deleteTemplate(id);
    return true;
  } catch {
    set({ templates: before, saveFailed: true });
    return false;
  }
}
