"use client";

import * as React from "react";

import { isNotIntegratedError } from "@/lib/data/source";

import { getRepository } from "./data";

export type OpenDocumentProblem = "failed" | "not-connected" | null;

/**
 * Opens a process's PDF in a new browser tab. The tab is opened on the press itself,
 * so the browser treats it as the person's own act and doesn't block it, and is pointed
 * at the PDF once it arrives; on failure it closes again and `problem` says why.
 */
export function useOpenProcessDocument(): {
  open: (id: string) => void;
  problem: OpenDocumentProblem;
} {
  const [problem, setProblem] = React.useState<OpenDocumentProblem>(null);
  const open = React.useCallback((id: string) => {
    const tab = window.open("", "_blank");
    Promise.resolve()
      .then(() => getRepository().getProcessDocument(id))
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        if (tab) tab.location.href = url;
        else window.open(url, "_blank");
        setProblem(null);
      })
      .catch((error: unknown) => {
        tab?.close();
        setProblem(isNotIntegratedError(error) ? "not-connected" : "failed");
      });
  }, []);
  return { open, problem };
}
