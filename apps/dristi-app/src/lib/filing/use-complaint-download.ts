"use client";

import * as React from "react";

import { IS_SANDBOX, isNotIntegratedError } from "@/lib/data/source";

import { downloadComplaintPdf } from "./complaint-pdf-download";
import type { FilingDraft } from "./types";

export type ComplaintDownloadState =
  | { status: "idle" }
  | { status: "preparing" }
  | { status: "done" }
  | { status: "not-connected" }
  | { status: "failed" };

/**
 * Download the complaint PDF the backend renders from the saved case, to print and sign
 * on paper. A locked case answers with the copy being signed. `download` is `null` for a
 * draft that never reached the backend, and for a scrutiny correction, whose changes are
 * in this browser and not in the backend's PDF: the host prints the page instead. In the sandbox
 * such a draft (the seeded samples) asks by its own id and gets the sample PDF, so the
 * demo behaves as a real filing does. Only this window needs the state; nothing is kept.
 */
export function useComplaintDownload(
  draft: Pick<FilingDraft, "id" | "caseId" | "scrutinyReturn">,
): {
  state: ComplaintDownloadState;
  /** Answers where it ended, for a host that reports it its own way (a toast on a page). */
  download: (() => Promise<ComplaintDownloadState>) | null;
} {
  const [state, setState] = React.useState<ComplaintDownloadState>({ status: "idle" });
  const caseId = draft.scrutinyReturn
    ? undefined
    : (draft.caseId ?? (IS_SANDBOX ? draft.id : undefined));

  const download = React.useCallback(async (): Promise<ComplaintDownloadState> => {
    if (!caseId) return { status: "idle" };
    setState({ status: "preparing" });
    let next: ComplaintDownloadState;
    try {
      await downloadComplaintPdf(caseId);
      next = { status: "done" };
    } catch (error: unknown) {
      next = isNotIntegratedError(error) ? { status: "not-connected" } : { status: "failed" };
    }
    setState(next);
    return next;
  }, [caseId]);

  return { state, download: caseId ? download : null };
}
