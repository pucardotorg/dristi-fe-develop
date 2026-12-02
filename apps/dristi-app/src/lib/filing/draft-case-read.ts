/**
 * The whole draft caught up with its backend case, in one pass, as the draft opens.
 *
 * Every screen (the steps, the rail, the preview, signing) then starts from what the case
 * holds, not from whatever this browser last saw. Each part is merged by the rules its
 * step already follows (`case-read.ts`, `case-details-read.ts`, `intake-read.ts`): edits
 * not saved yet and rows never saved stay as typed, and what only this browser knows (an
 * OTP check, when a declaration was made) is carried over.
 *
 * Pure, so it is tested without rendering.
 */

import {
  accusedFromCase,
  advocatesFromCase,
  complainantsFromCase,
  witnessesFromCase,
} from "./case-read";
import {
  adrFromCase,
  affidavitFromCase,
  chequesFromCase,
  jurisdictionFromCase,
  noticesFromCase,
} from "./case-details-read";
import type { CaseDocumentRead, CaseRead } from "./data/cases-api";
import { intakeFromCase } from "./intake-read";
import type { Complainant, FilingDraft, UserProfile } from "./types";

export type CaseReadContext = {
  /** Who is signed in: decides which complainant is "you". `null` when unknown. */
  profile: UserProfile | null;
  /** The standard affidavit text for a draft, to tell it from the filer's own. */
  standardAffidavit: (draft: FilingDraft) => string;
  /** The case participant a complainant was saved as, for the advocates' clients. */
  participantIdOf: (complainant: Complainant) => string | undefined;
};

/** Put the case's copy of every part on `draft` (in place). */
export function applyCaseToDraft(
  draft: FilingDraft,
  read: CaseRead,
  documents: CaseDocumentRead[],
  context: CaseReadContext,
): void {
  // Complainants first: the advocates' clients are complainants.
  draft.complainants = complainantsFromCase(read, draft.complainants, context.profile).parties;
  draft.accused = accusedFromCase(read, draft.accused).parties;
  draft.witnesses = witnessesFromCase(read, draft.witnesses).parties;
  draft.advocates = advocatesFromCase(
    read,
    draft.advocates,
    draft.complainants,
    context.participantIdOf,
  ).parties;

  draft.cheques = chequesFromCase(read, draft.cheques);
  draft.notices = noticesFromCase(read, draft.notices);
  jurisdictionFromCase(read, draft);
  adrFromCase(read, draft);
  // Last of the form: the standard text is composed from the cheques and notices above.
  affidavitFromCase(read, draft, context.standardAffidavit(draft));

  draft.intake = intakeFromCase(read, documents, draft.intake);
}
