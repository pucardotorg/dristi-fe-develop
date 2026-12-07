/**
 * Assemble the inputs the existing correction screen needs from the backend, so it can run
 * against a real case instead of the sandbox tasks store.
 *
 * The screen reads a fully-populated filing *draft* (by `DefectTarget`) and a list of FE
 * `Defect`s. Here we (1) hydrate a draft with the case's values at the flagged sections, and
 * (2) turn the backend corrections into the `Defect[]` the screen reads — field flags the
 * form can render, with their filed value as the baseline. Documents and fields the form has
 * no control for are assembled by a later step. Pure, so it is tested without the screen.
 */

import type { Defect } from "@/lib/tasks/types";

import { chequesFromCase, jurisdictionFromCase, noticesFromCase } from "./case-details-read";
import { complainantsFromCase } from "./case-read";
import { fieldTargetForRef } from "./correction-targets";
import type { CaseRead } from "./data/cases-api";
import type { Corrections } from "./data/repository";
import { readTarget } from "./targets";
import type { FilingDraft, UserProfile } from "./types";

/**
 * Put the backend case's filed values on a draft, at the sections a scrutiny flag can point
 * at: cheques (with their return memos), demand notices, jurisdiction, and the complainants.
 * The rest of the draft stays as it was — the correction screen only reads the flagged parts.
 */
export function hydrateCorrectionDraft(
  read: CaseRead,
  draft: FilingDraft,
  profile: UserProfile | null,
): FilingDraft {
  const next: FilingDraft = {
    ...draft,
    cheques: chequesFromCase(read, draft.cheques),
    notices: noticesFromCase(read, draft.notices),
    complainants: complainantsFromCase(read, draft.complainants, profile).parties,
  };
  jurisdictionFromCase(read, next);
  return next;
}

/**
 * The backend corrections as the correction screen's `Defect[]`: each field flag the form can
 * render, with the filed value (read from the hydrated draft) as the baseline the screen
 * measures a change against. Documents and fields with no form control are left out here.
 */
export function buildCorrectionDefects(corrections: Corrections, draft: FilingDraft): Defect[] {
  const defects: Defect[] = [];
  for (const item of [...corrections.flags, ...corrections.documentIssues]) {
    if (item.kind !== "field") continue;
    const target = fieldTargetForRef(item.ref, item.label, item.section);
    if (!target) continue;
    defects.push({
      n: defects.length + 1,
      target,
      note: item.note,
      valueAtReturn: readTarget(draft, target),
    });
  }
  return defects;
}
