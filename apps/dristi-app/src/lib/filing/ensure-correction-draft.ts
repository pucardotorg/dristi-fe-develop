"use client";

/**
 * A browser filing draft for a returned case, hydrated from the backend, so the existing
 * correction screen (which reads/writes a draft) can run against a real case. The draft is
 * the filing form's working copy in every build; here it is seeded from the backend case
 * rather than from a sandbox fixture. Reopening reuses the existing draft so in-progress
 * edits are not thrown away.
 */

import { createBlankDraft } from "./blank";
import { hydrateCorrectionDraft } from "./correction-draft";
import { getCaseFilingRepository, getRepository } from "./data";
import type { FilingDraft, UserProfile } from "./types";

/** The browser draft id a correction uses for a case — stable, so reopening reuses it. */
export function correctionDraftId(caseId: string): string {
  return `corr-${caseId}`;
}

/** Ensure the correction draft exists (hydrated from the backend case), and return it. */
export async function ensureCorrectionDraft(
  caseId: string,
  profile: UserProfile | null,
): Promise<FilingDraft> {
  const draftId = correctionDraftId(caseId);
  const repo = getRepository();
  const existing = await repo.getDraft(draftId);
  // A draft built before the parties were hydrated from the case alone still carries the blank
  // starter complainant (no saved id) ahead of the real one, so a correction on complainant 0
  // reads an empty row. Every complainant of a hydrated draft is on the case, so rebuild it.
  const stale = existing?.complainants.some((c) => !c.caseParticipantIds?.length) ?? false;
  if (existing && !stale) return existing;

  const read = await getCaseFilingRepository().getCase(caseId);
  const base: FilingDraft = { ...createBlankDraft(draftId, profile), caseId };
  const hydrated = hydrateCorrectionDraft(read, base, profile);
  await repo.putDraft(hydrated);
  return hydrated;
}
