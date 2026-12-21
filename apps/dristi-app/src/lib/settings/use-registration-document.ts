"use client";

import * as React from "react";

import { isNotIntegratedError } from "@/lib/data/source";

import { getRepository } from "./data";
import type { RegistrationDocument } from "./types";

export type RegistrationDocumentState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; document: RegistrationDocument | null }
  | { status: "not-connected" }
  | { status: "error" };

export type UseRegistrationDocument = RegistrationDocumentState & { retry: () => void };

type Settled = Exclude<RegistrationDocumentState, { status: "idle" | "loading" }>;

/**
 * The signed-in advocate's or clerk's bar ID, read when `enabled` (once Settings knows the
 * account is one). Other tabs need not see it: nothing here changes it.
 */
export function useRegistrationDocument(enabled: boolean): UseRegistrationDocument {
  const [attempt, setAttempt] = React.useState(0);
  const [settled, setSettled] = React.useState<(Settled & { attempt: number }) | null>(null);

  React.useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    getRepository()
      .getRegistrationDocument()
      .then((document) => {
        if (!cancelled) setSettled({ status: "ready", document, attempt });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setSettled({ status: isNotIntegratedError(error) ? "not-connected" : "error", attempt });
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, attempt]);

  const retry = React.useCallback(() => setAttempt((current) => current + 1), []);
  if (!enabled) return { status: "idle", retry };
  // A retry shows loading until its own answer lands, without a setState in the effect.
  if (!settled || settled.attempt !== attempt) return { status: "loading", retry };
  if (settled.status === "ready") return { status: "ready", document: settled.document, retry };
  return { status: settled.status, retry };
}
