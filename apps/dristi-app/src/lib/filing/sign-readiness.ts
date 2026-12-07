/**
 * Whether the Sign step can be opened (issue #82).
 *
 * Signing waits for a complete filing, the way paying waits for signing. Until every
 * section is complete, the steps menu locks Sign and says why; Preview, which lists what
 * is left, is the way in ("Continue to sign"). Preview itself is never blocked: its
 * summary is drawn from the draft, and its Complaint PDF is fetched on an incomplete
 * filing too, with blanks printing as they are (owner, 2026-11-30 and 2026-12-03; the
 * e-filing PRD §5 gates Preview, see `docs/product/open-questions.md`). Only signing and
 * paying need everything in place. A filing saved on the backend case is checked again
 * there when Sign is asked for (`readyForSigning`), and locked with the copy everyone
 * signs only once a way to sign is chosen (`lockForSigning`). The rail's lock means an
 * incomplete filing never gets here, so the step does not check completeness again
 * (owner, 2026-11-30).
 */

import { sectionComplete } from "./selectors";
import type { FilingDraft } from "./types";

/**
 * Something has gone out for signature, been signed or uploaded signed. From then on the
 * filing everyone signs is fixed: parties and documents cannot change under the signatures
 * (PRD §20.2), and each attached file's last page is signed (SIG-09).
 */
export function signingStarted(draft: FilingDraft): boolean {
  const { sign } = draft;
  return sign.requestedAt !== null || !!sign.signedCopy || Object.keys(sign.signed).length > 0;
}

/**
 * The documents are read-only: signing has started, or the case is filed. Viewing still
 * works. A scrutiny return reopens them through the correction round, which decides there
 * which ones may change.
 */
export function documentsLocked(draft: FilingDraft): boolean {
  if (draft.scrutinyReturn) return false;
  return draft.status === "filed" || signingStarted(draft);
}

/**
 * True while Sign stays locked: the filing is not complete (Preview's rule) and nothing has
 * gone out for signature yet. A complaint already sent, signed, uploaded, filed or returned
 * by scrutiny keeps its Sign step, so signatures in progress are never hidden.
 */
export function signStepLocked(draft: FilingDraft): boolean {
  if (draft.status === "filed" || draft.scrutinyReturn) return false;
  if (signingStarted(draft)) return false;
  return !sectionComplete(draft, "preview");
}
