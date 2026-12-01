/**
 * Where the filer is in a draft, kept apart from the draft itself: the step they were last
 * on, the steps they have opened and the notices they have dismissed. It only steers this
 * browser's view of the draft (where "Continue" resumes, which steps show their tick), so
 * it lives in localStorage, one key per draft, and the rest of the working copy stays in
 * IndexedDB. Another device starts from the first step with no ticks and no notices
 * dismissed.
 *
 * These are the pure parts; `data/indexeddb.ts` does the reading and writing.
 */

import { FILING_STEPS, WALK_ORDER } from "./steps";
import type { FilingDraft, StepId } from "./types";

export type DraftProgress = Pick<FilingDraft, "lastStep" | "visited" | "dismissed">;

/** A draft as IndexedDB holds it: older records still carry the progress fields. */
export type StoredDraft = Omit<FilingDraft, keyof DraftProgress> & Partial<DraftProgress>;

export const PROGRESS_KEY_PREFIX = "dristi-filing-progress:";

export function progressKey(draftId: string): string {
  return `${PROGRESS_KEY_PREFIX}${draftId}`;
}

/** The draft's progress, and the draft without it. */
export function splitProgress(draft: FilingDraft): {
  stored: StoredDraft;
  progress: DraftProgress;
} {
  const { lastStep, visited, dismissed, ...stored } = draft;
  const progress: DraftProgress = { lastStep, dismissed };
  if (visited) progress.visited = visited;
  return { stored, progress };
}

const NOTHING_DISMISSED: FilingDraft["dismissed"] = {
  advocateInfo: false,
  accusedAddress: false,
};

/**
 * The whole draft again. Saved progress wins; a draft saved before progress moved still
 * has its own fields, and one with neither opens on the first step.
 */
export function joinProgress(stored: StoredDraft, saved: DraftProgress | null): FilingDraft {
  const progress: DraftProgress = {
    lastStep: saved?.lastStep ?? stored.lastStep ?? WALK_ORDER[0],
    dismissed: { ...NOTHING_DISMISSED, ...stored.dismissed, ...saved?.dismissed },
  };
  const visited = saved?.visited ?? stored.visited;
  if (visited) progress.visited = visited;
  return { ...stored, ...progress };
}

const STEPS: StepId[] = ["upload", ...FILING_STEPS.map((step) => step.id)];

function isStep(value: unknown): value is StepId {
  return STEPS.some((step) => step === value);
}

/** Saved progress read back, or `null` when there is none or it cannot be read. */
export function parseProgress(raw: string | null): DraftProgress | null {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!value || typeof value !== "object") return null;
  const record: Record<string, unknown> = { ...value };
  if (!isStep(record.lastStep)) return null;
  const progress: DraftProgress = {
    lastStep: record.lastStep,
    dismissed: { ...NOTHING_DISMISSED },
  };
  if (Array.isArray(record.visited)) progress.visited = record.visited.filter(isStep);
  if (record.dismissed && typeof record.dismissed === "object") {
    const dismissed: Record<string, unknown> = { ...record.dismissed };
    progress.dismissed = {
      advocateInfo: dismissed.advocateInfo === true,
      accusedAddress: dismissed.accusedAddress === true,
    };
  }
  return progress;
}
