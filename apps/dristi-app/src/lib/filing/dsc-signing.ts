/**
 * Signing a complaint with a DSC, once the backend has opened the attempt: the signing app
 * on this computer signs, the backend checks and stores the signature, and it is recorded
 * on the case. Three steps in three places, so each can fail with the ones before it done.
 *
 * `runDscAttempt` goes on from wherever an attempt got to (`DscProgress`), so a signature
 * already made is never asked for twice, and one that never started uses the attempt the
 * backend already holds open. That matters: the backend refuses a second attempt while the
 * first is open (20 to 25 minutes, until dristi-be PR 570), so a new one on every "try
 * again" would lock the person out over a signing app that was not running.
 *
 * `dscProblemOf` says which case a failure is, by the step it came from.
 */

import { isApiError } from "@/lib/api";
import { isNotIntegratedError } from "@/lib/data/source";
import { getRepository as getEsignRepository, type EsignRepository } from "@/lib/esign/data";
import { isDscAgentError } from "@/lib/esign/dsc-agent";
import type { DscNotice, DscOutcome } from "@/lib/esign/dsc-cases";
import { DscTimeoutError, type LocalAppAccess } from "@/lib/esign/dsc-device";
import { isSettled, MAX_POLLS, pollDelayMs } from "@/lib/esign/esign-flow";
import { DSC_SIGNING_METHOD, type EsignTransaction } from "@/lib/esign/types";

import { ESIGN_MODULE, type DscAttempt, type EsignStart } from "./case-esign";
import { signingFailure, type SigningFailure } from "./signing-package";
import type { EsignAttempt } from "./types";

/** Why a DSC signature did not start or finish. */
export type DscProblem =
  | { kind: "notice"; notice: Exclude<DscNotice, "open"> }
  /** Refused until the person's own open attempt ends, at `opensAt`. */
  | { kind: "notice"; notice: "open"; opensAt: Date }
  | { kind: "outcome"; outcome: DscOutcome }
  /** Not about the DSC: the same reasons, in the same words, as any other way to e-sign. */
  | { kind: "other"; reason: DscOtherReason };

export type DscOtherReason =
  "no-package" | "not-a-signer" | "already-signed" | "not-connected" | SigningFailure;

/** Which of the steps a failure came from. */
export type DscStep = "starting" | "signing" | "saving" | "recording";

/** How far an attempt got. Kept in memory only: it holds a signature in someone's name. */
export type DscProgress = {
  attempt: DscAttempt;
  /** The signature, once the signing app made it. */
  pkcs7?: string;
  /** The signed copy, once the backend stored it. */
  signedFileId?: string;
};

export type DscResult =
  | { kind: "signed" }
  /** `progress` is what a next try goes on from; `null` when it has to start afresh. */
  | { kind: "problem"; problem: DscProblem; progress: DscProgress | null };

const notice = (name: Exclude<DscNotice, "open">): DscProblem => ({ kind: "notice", notice: name });
const outcome = (name: DscOutcome): DscProblem => ({ kind: "outcome", outcome: name });
const other = (reason: DscOtherReason): DscProblem => ({ kind: "other", reason });

/* ─────────────────────────────── Which case it is ───────────────────────────────── */

/** E-sign switched off, not set up, or the DSC not enabled; or it could not be prepared. */
const OFF_CODES = ["E03026", "E03008", "E03028", "E03006", "E03007", "E03009", "E03010"];
/** The same three "switched off" codes, which also mean that once a signature is made. */
const SWITCHED_OFF_CODES = OFF_CODES.slice(0, 3);

/**
 * Codes for a certificate the backend would not take. It has one for every reason today
 * (E03032: expired, not trusted, not theirs, not for signing). The three sandbox codes
 * stand for the ones it is asked to add, so each case can be seen; put the real codes here
 * when they exist.
 */
const CERTIFICATE_CODES: Record<string, DscOutcome> = {
  E03032: "cert",
  SANDBOX_DSC_NOT_YOURS: "wrong",
  SANDBOX_DSC_EXPIRED: "expired",
  SANDBOX_DSC_NOT_LICENSED: "refused",
};

/**
 * The signature came back but could not be used: missing, damaged, not over this document,
 * too late, for an attempt already over, or not stored. Signing again is the way on.
 */
const UNUSABLE_CODES = [
  "E03029",
  "E03030",
  "E03031",
  "E03014",
  "E03016",
  "E03007",
  "E03020",
  "E03021",
];

/** "That participant has already signed": the recording went through on an earlier try. */
const E_ALREADY_RECORDED = "E07007";
/** The case is not out for signature any more: it was returned to draft to be edited. */
const E_NOT_PENDING_SIGNATURE = "E07004";

/** The signing app's own words for a token that is not there (OnCourts Bulk Sign, 2026-12). */
const NO_TOKEN = /no dsc token/i;

/** The browser was asked, or refused; without a yes, nothing on this computer is reached. */
function notLetThrough(access: LocalAppAccess): boolean {
  return access === "denied" || access === "prompt";
}

/**
 * The case a failure is. `access` is what the browser says about reaching the signing app,
 * read again after the failure: a browser that blocks it and an app that is not running
 * fail the same way.
 */
export function dscProblemOf(
  error: unknown,
  step: DscStep,
  { access = "unknown" }: { access?: LocalAppAccess } = {},
): DscProblem {
  if (error instanceof DscTimeoutError) return outcome("slow");
  if (isDscAgentError(error)) {
    switch (error.failure.kind) {
      case "bad-address":
        return notice("setup");
      case "unreachable":
        return notice(notLetThrough(access) ? "browser" : "app");
      case "failed":
        return NO_TOKEN.test(error.failure.message) ? notice("token") : outcome("verify");
    }
  }
  if (isNotIntegratedError(error)) return other("not-connected");
  if (!isApiError(error)) {
    // An answer nobody could read. Past the start, a signature may be waiting on it.
    if (step === "starting") return other("other");
    return outcome(step === "signing" ? "verify" : "save");
  }

  const has = (codes: readonly string[]) => codes.some((code) => error.hasCode(code));
  if (error.status === 401) return other("session-ended");
  // Larger than the server takes: the signing app attached more than a signature.
  if (error.status === 413) return notice("setup");
  if (error.hasCode("E07038")) return outcome("changed");
  if (step === "starting") {
    const down = error.status === 502 || error.status === 503 || error.status === 504;
    return has(OFF_CODES) || down ? notice("off") : other(signingFailure(error));
  }
  if (step === "recording") {
    return outcome(error.hasCode(E_NOT_PENDING_SIGNATURE) ? "changed" : "save");
  }
  if (has(SWITCHED_OFF_CODES)) return notice("off");
  const certificate = error.codes.find((code) => code in CERTIFICATE_CODES);
  if (certificate) return outcome(CERTIFICATE_CODES[certificate]);
  if (has(UNUSABLE_CODES)) return outcome("verify");
  // No answer, or the server's own failure: the signature is good, and can be sent again.
  const unanswered = error.kind !== "http" || error.status >= 500;
  return outcome(unanswered ? "save" : "verify");
}

/** What an attempt the backend would not open as a DSC one means. */
export function problemOfStart(kind: Exclude<EsignStart["kind"], "client-signature">): DscProblem {
  // A provider's page in answer to a DSC, or an address that can't be trusted.
  return kind === "redirect" || kind === "bad-provider" ? notice("setup") : other(kind);
}

/** How long the backend holds a person's own attempt once dristi-be PR 570 is in. */
export const RESTART_COOLDOWN_MS = 30_000;

/**
 * How long past its `expires_at` the backend can still hold an attempt open, until PR 570:
 * a 5-minute grace period, then a clean-up that runs every 5 minutes (dristi-be
 * `expire_stale_transactions`). The longest wait, so the time named is never too early.
 */
export const HELD_AFTER_EXPIRY_MS = 10 * 60_000;

/**
 * When the person can sign again, if what refused them is an attempt of their own that is
 * still open; `null` when it is not. Today the backend answers "not permitted" (E03005)
 * until it clears the attempt away (`HELD_AFTER_EXPIRY_MS`). With dristi-be PR 570 it answers "in progress" (E03011) for
 * the attempt's first 30 seconds, and after that the same code means someone else.
 */
export function ownAttemptOpensAt(
  error: unknown,
  attempts: readonly (EsignAttempt | null | undefined)[],
  now: Date,
): Date | null {
  if (!isApiError(error)) return null;
  const ends = attempts.flatMap((attempt) => {
    if (!attempt) return [];
    const end = error.hasCode("E03011")
      ? Date.parse(attempt.startedAt) + RESTART_COOLDOWN_MS
      : error.hasCode("E03005")
        ? Date.parse(attempt.expiresAt ?? "") + HELD_AFTER_EXPIRY_MS
        : NaN;
    return end > now.getTime() ? [end] : [];
  });
  return ends.length ? new Date(Math.max(...ends)) : null;
}

/** The minute to name for a time: rounded up, so it is never one that has already come. */
export function nextMinute(at: Date): Date {
  return new Date(Math.ceil(at.getTime() / 60_000) * 60_000);
}

/** The time as it is said: "4:52 pm", and in Hindi "शाम 4:52", which reads before "बजे". */
export function clockTime(at: Date, locale: string): string {
  return new Intl.DateTimeFormat(
    `${locale}-IN`,
    locale === "hi"
      ? { hour: "numeric", minute: "2-digit", dayPeriod: "short" }
      : { timeStyle: "short" },
  ).format(at);
}

/* ─────────────────────────────── Getting it signed ──────────────────────────────── */

/** An attempt this close to its end is not signed on: the signature would arrive late. */
const TOO_CLOSE_MS = 60_000;

/**
 * Whether a held attempt can still be gone on from. With a signature made, always: the
 * backend answers for it. Without one, only while the backend still holds it open.
 */
export function canResume(progress: DscProgress, now: Date): boolean {
  if (progress.pkcs7 || progress.signedFileId) return true;
  return Date.parse(progress.attempt.request.expiresAt) - now.getTime() > TOO_CLOSE_MS;
}

type EsignCalls = Pick<EsignRepository, "signWithDscAgent" | "completeSigning" | "getTransaction">;

export type DscRunDeps = {
  esign?: EsignCalls;
  /** Record the signed copy for the participant whose box it fills. */
  record: (attempt: DscAttempt, signedFileId: string) => Promise<void>;
  /** What the browser says about the signing app now, read after it could not be reached. */
  access?: () => Promise<LocalAppAccess>;
  /** Called as each step is done, so the progress outlives this call. */
  onProgress?: (progress: DscProgress) => void;
  pause?: (ms: number) => Promise<void>;
};

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** The attempt, once the backend is done with a signature it is already working on. */
async function settled(
  transactionId: string,
  esign: EsignCalls,
  pause: (ms: number) => Promise<void>,
): Promise<EsignTransaction> {
  let latest = await esign.getTransaction(transactionId);
  for (let n = 0; !isSettled(latest.status) && n < MAX_POLLS; n += 1) {
    await pause(pollDelayMs(n));
    latest = await esign.getTransaction(transactionId);
  }
  return latest;
}

/** Hand the signature over. Sent twice (E03011), the first one's answer is waited for. */
async function store(
  transactionId: string,
  pkcs7: string,
  esign: EsignCalls,
  pause: (ms: number) => Promise<void>,
): Promise<EsignTransaction> {
  try {
    return await esign.completeSigning(transactionId, pkcs7);
  } catch (error) {
    if (!(isApiError(error) && error.hasCode("E03011"))) throw error;
    return settled(transactionId, esign, pause);
  }
}

/** Take an attempt from where it got to until it is recorded, or say what stopped it. */
export async function runDscAttempt(from: DscProgress, deps: DscRunDeps): Promise<DscResult> {
  const { esign = getEsignRepository(), record, access, onProgress, pause = sleep } = deps;
  const { attempt } = from;
  const { transactionId } = attempt.request;
  const stopped = (problem: DscProblem, progress: DscProgress | null): DscResult => ({
    kind: "problem",
    problem,
    progress,
  });
  let progress = from;
  const reached = (next: DscProgress) => {
    progress = next;
    onProgress?.(next);
  };

  if (!progress.pkcs7 && !progress.signedFileId) {
    try {
      reached({ attempt, pkcs7: await esign.signWithDscAgent(attempt.request) });
    } catch (error) {
      const problem = dscProblemOf(error, "signing", { access: await access?.() });
      // Nothing reached the backend, so the attempt it holds open is still good.
      return stopped(problem, { attempt });
    }
  }

  if (!progress.signedFileId) {
    let answer: EsignTransaction;
    try {
      answer = await store(transactionId, progress.pkcs7 ?? "", esign, pause);
    } catch (error) {
      const problem = dscProblemOf(error, "saving");
      return stopped(problem, keepsSignature(problem) ? progress : null);
    }
    if (!isSettled(answer.status)) return stopped(outcome("save"), progress);
    if (answer.status !== "SUCCESS" || !answer.signedFileId)
      return stopped(outcome("verify"), null);
    reached({ ...progress, signedFileId: answer.signedFileId });
  }

  try {
    await record(attempt, progress.signedFileId ?? "");
  } catch (error) {
    if (isApiError(error) && error.hasCode(E_ALREADY_RECORDED)) return { kind: "signed" };
    const problem = dscProblemOf(error, "recording");
    return stopped(problem, keepsSignature(problem) ? progress : null);
  }
  return { kind: "signed" };
}

/** The signature is still good: only its way to the case failed, or the session did. */
function keepsSignature(problem: DscProblem): boolean {
  if (problem.kind === "outcome") return problem.outcome === "save";
  return problem.kind === "other" && problem.reason === "session-ended";
}

/**
 * Sandbox only: a DSC attempt for a draft with no backend case (the sample drafts), as
 * `beginSandboxEsign` opens an Aadhaar one. It names the draft itself; nothing is signed.
 */
export async function beginSandboxDsc(draftId: string): Promise<EsignStart> {
  const request = await getEsignRepository().startSigning({
    module: ESIGN_MODULE,
    entityType: "CASE_FILING",
    entityId: draftId,
    fileId: "sandbox-sample-complaint",
    placeholder: { page: 1, x: 0, y: 0, width: 1, height: 1 },
    organizationId: null,
    signingMethod: DSC_SIGNING_METHOD,
  });
  return {
    kind: "client-signature",
    attempt: { caseId: draftId, request, participantId: draftId },
  };
}
