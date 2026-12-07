"use client";

/**
 * Read the backend case once as a draft opens and catch the whole draft up with it
 * (`applyCaseToDraft`), so every screen starts from the case. Returns `true` once that is
 * done, or once there is nothing to read.
 *
 * Nothing to read: a draft without a `caseId` (sample and batch drafts), a case not
 * created yet, or a backend that has no case reads yet. A read that fails otherwise leaves
 * the browser's copy as it was, so the draft still opens.
 *
 * A case out for e-signature also has its signing package read, so the Aadhaar signatures
 * show on every screen (preview, rail, dashboard) on any device, not only once Sign opens
 * (`applySigningPackage`). Other signing records are not read here yet.
 *
 * The cheque baselines are seeded from the same read, so the first edit after opening
 * only PATCHes the row it changed. The party and advocate steps still read the case before
 * their first save: that read is how they know which parties are already saved.
 */

import * as React from "react";

import { isApiError } from "@/lib/api";
import { isNotIntegratedError } from "@/lib/data/source";

import { getCaseFilingRepository } from "./data";
import type { CaseRead } from "./data/cases-api";
import { applyCaseToDraft } from "./draft-case-read";
import { useProfile } from "./profile";
import { applySigningPackage, signsOnBackend } from "./signing-package";
import { useFiling } from "./store";
import type { FilingDraft } from "./types";
import { savedParticipantIds } from "./use-case-parties";
import { chequeEvidenceStateFor, seedChequeEvidenceState } from "./use-cheque-evidence";

const participantIdOf = (c: FilingDraft["complainants"][number]) => savedParticipantIds(c)[0];

export function useCaseCatchUp(standardAffidavit: (draft: FilingDraft) => string): boolean {
  const { draft, update, latest } = useFiling();
  const { profile, ready: profileReady } = useProfile();
  const caseId = draft.caseId;
  // The draft id this browser has caught up; a different draft reads its own case.
  const [doneFor, setDoneFor] = React.useState<string | null>(null);

  const standardRef = React.useRef(standardAffidavit);
  React.useEffect(() => {
    standardRef.current = standardAffidavit;
  });

  React.useEffect(() => {
    if (!caseId || !profileReady) return;
    const controller = new AbortController();
    const cases = getCaseFilingRepository();
    const finish = () => {
      if (!controller.signal.aborted) setDoneFor(caseId);
    };
    // The signatures are extra: a package that can't be read leaves the draft's marks as
    // they are, and the Sign step reads it again. A case still being drafted has none, so
    // it is not asked for (the backend would answer 404 on every opening).
    const signingPackage = (read: CaseRead) =>
      signsOnBackend(latest()) && read.status !== "DRAFT_IN_PROGRESS"
        ? cases.getSigningPackage(caseId, controller.signal).catch(() => null)
        : null;
    Promise.all([cases.getCase(caseId), cases.listDocuments(caseId, controller.signal)])
      .then(async ([read, documents]) => [read, documents, await signingPackage(read)] as const)
      .then(([read, documents, pkg]) => {
        if (controller.signal.aborted) return;
        const context = { profile, standardAffidavit: standardRef.current, participantIdOf };
        const at = new Date().toISOString();
        // Signatures after the case: a signer's slot is found by the participant ids the
        // case read gives the parties.
        const catchUp = (d: FilingDraft) => {
          applyCaseToDraft(d, read, documents, context);
          if (pkg) applySigningPackage(d, pkg, at);
        };
        const current = latest();
        const caughtUp = structuredClone(current);
        catchUp(caughtUp);
        seedChequeEvidenceState(caughtUp, read, chequeEvidenceStateFor(caseId));
        // Write only when the case adds something, so opening a draft that is already
        // current does not save it again.
        if (JSON.stringify(caughtUp) !== JSON.stringify(current)) update(catchUp);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || isNotIntegratedError(error)) return;
        if (isApiError(error) && (error.kind === "aborted" || error.status === 404)) return;
        console.warn("[filing] couldn't read the draft from its case", error);
      })
      .finally(finish);
    return () => controller.abort();
  }, [caseId, profileReady, profile, update, latest]);

  return !caseId || doneFor === caseId;
}
