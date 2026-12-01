"use client";

/**
 * Put the case's documents back in the upload checklist as a step that shows it opens
 * (`intakeFromCase`). Slots this browser already fills are kept, so on the device the
 * filing was made on this changes nothing.
 *
 * A read that fails leaves the checklist as it was; a case not created yet has nothing to
 * read. A draft without a `caseId` (sample and batch drafts) is never read.
 */

import * as React from "react";

import { isApiError } from "@/lib/api";
import { isNotIntegratedError } from "@/lib/data/source";

import { getCaseFilingRepository } from "./data";
import { intakeFromCase } from "./intake-read";
import { useFiling } from "./store";

export function useLoadIntakeFromCase() {
  const { draft, update, latest } = useFiling();
  const caseId = draft.caseId;

  React.useEffect(() => {
    if (!caseId) return;
    const controller = new AbortController();
    const cases = getCaseFilingRepository();
    Promise.all([cases.getCase(caseId), cases.listDocuments(caseId, controller.signal)])
      .then(([read, documents]) => {
        if (controller.signal.aborted) return;
        // Nothing to put back (the usual case on this device): leave the draft unsaved.
        const current = latest().intake;
        if (JSON.stringify(intakeFromCase(read, documents, current)) === JSON.stringify(current)) {
          return;
        }
        update((d) => {
          d.intake = intakeFromCase(read, documents, d.intake);
        });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || isNotIntegratedError(error)) return;
        if (isApiError(error) && (error.kind === "aborted" || error.status === 404)) return;
        console.warn("[filing] couldn't read the upload checklist from the case", error);
      });
    return () => controller.abort();
  }, [caseId, update, latest]);
}
