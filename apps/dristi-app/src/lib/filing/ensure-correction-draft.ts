"use client";

/**
 * A browser filing draft for a returned case, hydrated from the backend, so the existing
 * correction screen (which reads/writes a draft) can run against a real case. The draft is
 * the filing form's working copy in every build; here it is seeded from the backend case
 * rather than from a sandbox fixture. Reopening reuses the existing draft so in-progress
 * edits are not thrown away.
 */

import { createBlankDraft } from "./blank";
import {
  CORRECTION_HYDRATION_VERSION,
  correctionDraftId,
  hydrateCorrectionDraft,
} from "./correction-draft";
import { getCaseFilingRepository, getRepository } from "./data";
import type { FilingDraft, UserProfile } from "./types";

/** Ensure the correction draft exists (hydrated from the backend case), and return it. */
export async function ensureCorrectionDraft(
  caseId: string,
  profile: UserProfile | null,
): Promise<FilingDraft> {
  const draftId = correctionDraftId(caseId);
  const repo = getRepository();
  const cases = getCaseFilingRepository();
  const existing = await repo.getDraft(draftId);

  // A draft built by an older hydration lacks something the screen now reads (the parties on
  // their own, the case's documents on their slots, the witnesses), so it is rebuilt from the
  // case. Nothing is lost: what a correction changes is written to the case as it is made.
  if (existing?.correctionHydration === CORRECTION_HYDRATION_VERSION) return existing;

  // Not best-effort: a flagged document is found through this list, and a screen that quietly
  // lost it would be one the filer can never finish.
  const [read, documents] = await Promise.all([cases.getCase(caseId), cases.listDocuments(caseId)]);
  const base: FilingDraft = { ...createBlankDraft(draftId, profile), caseId };
  const hydrated = hydrateCorrectionDraft(read, base, profile, documents);
  await repo.putDraft(hydrated);
  return hydrated;
}
