"use client";

import * as React from "react";

import { IS_SANDBOX } from "@/lib/data/source";
import { getRepository as getEsignRepository } from "@/lib/esign/data";
import type { SandboxDscScenario } from "@/lib/esign/dsc-cases";
import {
  DSC_ANSWER_LIMIT_MS,
  isHandheld,
  readLocalAppPermission,
  withTimeLimit,
  type LocalAppPermission,
} from "@/lib/esign/dsc-device";

import type { DscAttempt, EsignStart } from "./case-esign";
import {
  canResume,
  dscProblemOf,
  HELD_AFTER_EXPIRY_MS,
  ownAttemptOpensAt,
  problemOfStart,
  runDscAttempt,
  type DscProblem,
  type DscProgress,
  type DscResult,
} from "./dsc-signing";
import type { EsignAttempt } from "./types";

export type DscSigningState =
  | { status: "idle" }
  /** `asking`: the browser may be showing its own question about the signing app. */
  | { status: "signing"; asking: boolean }
  /** `at`: when it stopped, so the same problem twice is told apart. */
  | { status: "stopped"; problem: DscProblem; saving: boolean; at: number };

type Options = {
  /** What is being signed: one attempt at a time each, whichever window opened it. */
  subject: string;
  /** Open an attempt on the backend. */
  begin: () => Promise<EsignStart>;
  /** Record the signed copy on the case. */
  record: (attempt: DscAttempt, signedFileId: string) => Promise<void>;
  /** Attempts of this person's that may still be open on the backend. */
  openAttempts: readonly (EsignAttempt | null | undefined)[];
  /** The attempt now open, to remember past this page; `null` once it is over. */
  onAttempt: (attempt: EsignAttempt | null) => void;
};

/*
 * How far each attempt got, and the ones still running, for as long as the page is open.
 * Closing the window does not stop the signing app, so a window opened again joins the
 * attempt that is running instead of asking for a second signature, and one that was
 * stopped goes on from where it was. Never written to storage: it can hold a signature.
 */
const held = new Map<string, DscProgress>();
const running = new Map<string, Promise<DscResult>>();

const stoppedBy = (problem: DscProblem, progress: DscProgress | null = null): DscResult => ({
  kind: "problem",
  problem,
  progress,
});

/** The sandbox stands in for the browser's own question too: nothing is really asked. */
const SANDBOX_QUESTION_MS = 4_000;
/** The sandbox's app that never answers is given up on sooner, so nobody waits a minute. */
const SANDBOX_ANSWER_LIMIT_MS = 5_000;

function sandboxPermission(scenario: SandboxDscScenario): LocalAppPermission {
  const answered = new Promise<void>((resolve) => setTimeout(resolve, SANDBOX_QUESTION_MS));
  if (scenario === "first") return { access: "prompt", answered };
  return { access: scenario === "browser" ? "denied" : "unknown", answered };
}

/** Whether a DSC is added in Settings; `true` when nothing can say yet. */
async function dscLinked(): Promise<boolean> {
  try {
    return (await getEsignRepository().getDscLink()).linked;
  } catch {
    // Not connected, or unread. The backend checks the certificate itself after signing,
    // so not knowing here must never stop someone whose DSC is set up.
    return true;
  }
}

/**
 * Signing with a DSC, for a signing window: start it, and say where it stands. What can go
 * wrong, and which case each failure is, is in `dsc-signing.ts`.
 */
export function useDscSigning({ subject, begin, record, openAttempts, onAttempt }: Options) {
  const [state, setState] = React.useState<DscSigningState>({ status: "idle" });

  const run = async (scenario: SandboxDscScenario): Promise<DscResult> => {
    const esign = getEsignRepository();
    if (IS_SANDBOX) await esign.setSandboxDscScenario(scenario);
    const kept = held.get(subject);
    let progress = kept && canResume(kept, new Date()) ? kept : null;
    const signatureMade = !!(progress?.pkcs7 || progress?.signedFileId);

    let permission: LocalAppPermission | null = null;
    if (!signatureMade) {
      // Known before anything is opened on the backend, so nothing is left open there.
      // The window leaves My DSC out on a phone, so this is only for one that doesn't.
      if (isHandheld(navigator)) {
        return stoppedBy({ kind: "notice", notice: "phone" }, progress);
      }
      if (!(await dscLinked())) return stoppedBy({ kind: "notice", notice: "link" }, progress);
      permission = IS_SANDBOX ? sandboxPermission(scenario) : await readLocalAppPermission();
      if (permission.access === "denied") {
        return stoppedBy({ kind: "notice", notice: "browser" }, progress);
      }
    }

    if (!progress) {
      const inSandboxOnly: EsignAttempt | null =
        IS_SANDBOX && scenario === "open"
          ? {
              transactionId: "sandbox-open",
              startedAt: new Date().toISOString(),
              // Two minutes of waiting, not the backend's 25, so its end can be seen.
              expiresAt: new Date(Date.now() + 2 * 60_000 - HELD_AFTER_EXPIRY_MS).toISOString(),
            }
          : null;
      try {
        const started = await begin();
        if (started.kind !== "client-signature") return stoppedBy(problemOfStart(started.kind));
        progress = { attempt: started.attempt };
      } catch (error) {
        const opensAt = ownAttemptOpensAt(error, [...openAttempts, inSandboxOnly], new Date());
        return stoppedBy(
          opensAt ? { kind: "notice", notice: "open", opensAt } : dscProblemOf(error, "starting"),
        );
      }
      held.set(subject, progress);
      const { transactionId, expiresAt } = progress.attempt.request;
      onAttempt({ transactionId, expiresAt, startedAt: new Date().toISOString() });
    }

    const asked = permission?.access === "prompt" ? permission.answered : null;
    if (asked) {
      setState({ status: "signing", asking: true });
      void asked.then(() =>
        setState((now) => (now.status === "signing" ? { ...now, asking: false } : now)),
      );
    }
    const result = await runDscAttempt(progress, {
      esign: {
        signWithDscAgent: async (request) => {
          // The stand-in signing app can't be asked before the stand-in question is answered.
          if (IS_SANDBOX && asked) await asked;
          return withTimeLimit(
            (signal) => esign.signWithDscAgent(request, signal),
            scenario === "slow" ? SANDBOX_ANSWER_LIMIT_MS : DSC_ANSWER_LIMIT_MS,
            asked ?? undefined,
          );
        },
        completeSigning: (id, pkcs7) => esign.completeSigning(id, pkcs7),
        getTransaction: (id) => esign.getTransaction(id),
      },
      record,
      access: async () => (IS_SANDBOX ? "unknown" : (await readLocalAppPermission()).access),
      onProgress: (next) => held.set(subject, next),
    });
    if (result.kind === "problem" && result.progress) {
      held.set(subject, result.progress);
      return result;
    }
    held.delete(subject);
    // Signed, or ended by the backend. Refused before it looked (a notice), it is still open.
    if (result.kind === "signed" || result.problem.kind === "outcome") onAttempt(null);
    return result;
  };

  /**
   * Sign, or go on with a signature that is only waiting to be saved. Answers once it is
   * settled; the caller moves its window, and `state` says what to show meanwhile.
   */
  const start = async (scenario: SandboxDscScenario = "works"): Promise<DscResult | null> => {
    if (state.status === "signing" || (state.status === "stopped" && state.saving)) return null;
    const saving =
      state.status === "stopped" &&
      state.problem.kind === "outcome" &&
      state.problem.outcome === "save";
    setState(saving ? { ...state, saving: true } : { status: "signing", asking: false });

    let result: DscResult;
    try {
      const already = running.get(subject);
      const signing = already ?? run(scenario);
      if (!already) running.set(subject, signing);
      result = await signing;
    } catch (error) {
      result = stoppedBy(dscProblemOf(error, "starting"));
    } finally {
      running.delete(subject);
    }

    // Signed: still "signing" until the caller has shown it, so nothing flashes between.
    if (result.kind === "problem") {
      setState({ status: "stopped", problem: result.problem, saving: false, at: Date.now() });
    }
    return result;
  };

  const clear = React.useCallback(() => setState({ status: "idle" }), []);

  /** Another way of signing was refused over an attempt of this person's still open. */
  const waitUntil = (opensAt: Date) =>
    setState({
      status: "stopped",
      problem: { kind: "notice", notice: "open", opensAt },
      saving: false,
      at: Date.now(),
    });

  /* The wait is over: the ways to sign come back by themselves. */
  const opensAt =
    state.status === "stopped" && state.problem.kind === "notice" && state.problem.notice === "open"
      ? state.problem.opensAt.getTime()
      : null;
  React.useEffect(() => {
    if (opensAt === null) return;
    const timer = window.setTimeout(clear, Math.max(0, opensAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [opensAt, clear]);

  return { state, start, clear, waitUntil };
}
