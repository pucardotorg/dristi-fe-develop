/**
 * What the Sign step says about an Aadhaar e-sign attempt that did not end in a recorded
 * signature. C-DAC opens in the same tab, so every way back lands on Sign: the landing
 * route sends the result there (`?esign=…`), and an attempt the person walked away from is
 * found again from the draft (`sign.esignAttempt`). Either way the signing window opens on
 * the outcome, with the way forward, instead of a separate page with a Back link.
 */

import type { EsignFinish } from "./case-esign";
import type { EsignAttempt } from "./types";
import type { TransactionStatus } from "@/lib/esign/types";
import type { PaperFallbackReason } from "./types";

/**
 * - `unfinished`: the person left C-DAC's page before signing (Back, a closed page).
 * - `failed`: C-DAC reported a failure, including a cancel on its page: C-DAC sends no
 *   cancel code of its own, only "NA" (backend, 2026-12-11).
 * - `expired`: the attempt ran out of time.
 * - `pending`: C-DAC has not reported yet.
 * - `not-recorded`: signed at C-DAC, but the signature could not be added to the case.
 */
export type EsignOutcome = "unfinished" | "failed" | "expired" | "pending" | "not-recorded";

const OUTCOMES: readonly EsignOutcome[] = [
  "unfinished",
  "failed",
  "expired",
  "pending",
  "not-recorded",
];

/**
 * Whether "Try again" sends the same attempt back to C-DAC (the backend's `_retry`) rather
 * than starting a new one. `_retry` takes a failed or expired attempt (E03023 otherwise).
 * One left by the browser's Back stays PENDING, because C-DAC sends no callback, so it
 * starts a new attempt, which replaces the open one (dristi-be #533).
 */
export function retriesSameAttempt(outcome: EsignOutcome): boolean {
  return outcome === "failed" || outcome === "expired";
}

/**
 * How long after starting an attempt the same signer may start a new one in its place: the
 * backend's `ESIGN_RESTART_COOLDOWN_SECONDS`, 30 by default (dristi-be #533). The backend
 * does not send it, so this must match its setting: one set longer refuses a press after
 * 30 s with E03011, which then reads as someone else signing; one set to 0 makes the
 * person wait here for nothing. Every environment keeps the default until the backend
 * sends the restart time itself.
 */
export const ESIGN_RESTART_COOLDOWN_MS = 30_000;

/**
 * When Aadhaar e-sign can be started again after the person left C-DAC's page, or `null`
 * if it can be now. The attempt they left is still open, and the backend replaces it with
 * a new one once it is `ESIGN_RESTART_COOLDOWN_MS` old (dristi-be #533).
 */
export function reopensAt(
  outcome: EsignOutcome,
  attempt: EsignAttempt | null | undefined,
  now: Date,
): Date | null {
  if (outcome !== "unfinished" || !attempt) return null;
  const started = Date.parse(attempt.startedAt);
  if (Number.isNaN(started)) return null;
  const at = new Date(started + ESIGN_RESTART_COOLDOWN_MS);
  return at.getTime() > now.getTime() ? at : null;
}

/**
 * Whether closing the outcome window may forget the attempt. Not while it is inside its
 * 30-second cooldown: a press then is refused for it (E03011), and only the remembered
 * attempt tells the window that refusal is this person's own, not someone else signing.
 */
export function forgetsAttemptOnClose(
  outcome: EsignOutcome,
  attempt: EsignAttempt | null | undefined,
  now: Date = new Date(),
): boolean {
  return reopensAt(outcome, attempt, now) === null;
}

/**
 * Whether this browser started an attempt so recently that the backend's "a signing is in
 * progress" (E03011) is its own, inside the restart cooldown, rather than someone else's.
 */
export function ownAttemptInCooldown(
  attempt: EsignAttempt | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!attempt) return false;
  const started = Date.parse(attempt.startedAt);
  return !Number.isNaN(started) && now.getTime() - started < ESIGN_RESTART_COOLDOWN_MS;
}

/**
 * Whether the remembered attempt was started after this page opened: the person is on
 * their way to C-DAC with it, not back from it, so there is nothing to tell them yet.
 */
export function startedSince(attempt: EsignAttempt | null | undefined, openedAt: Date): boolean {
  if (!attempt) return false;
  const started = Date.parse(attempt.startedAt);
  return !Number.isNaN(started) && started >= openedAt.getTime();
}

/** The `?esign=` the landing route sends back to Sign, or `null` for anything else. */
export function parseEsignOutcome(value: string | null): EsignOutcome | "signed" | null {
  if (value === "signed") return "signed";
  return OUTCOMES.find((o) => o === value) ?? null;
}

/** The landing route's result, as Sign's `?esign=`. */
export function outcomeOfFinish(result: EsignFinish): EsignOutcome | "signed" {
  if (result.kind === "signed") return "signed";
  if (result.kind === "pending") return "pending";
  if (result.reason === "declined") return "failed";
  if (result.reason === "expired") return "expired";
  return "not-recorded";
}

/**
 * An attempt still remembered on the draft, read again on arriving at Sign. An open one
 * means the person came back without finishing; `finish` means it succeeded and only the
 * landing route's recording is left to do.
 */
export function outcomeOnArrival(status: TransactionStatus): EsignOutcome | "finish" {
  if (status === "SUCCESS") return "finish";
  if (status === "FAILURE") return "failed";
  if (status === "EXPIRED") return "expired";
  return "unfinished";
}

/**
 * The reason "Unable to e-sign?" starts on when the filer turns to paper from an attempt's
 * outcome: the window has just said what went wrong, so it isn't asked again blank. Only
 * a fair reading is given, and it stays selected for the filer to change: a lapsed request
 * is most often an OTP that never came; no answer, or a signature that couldn't be added,
 * is the service. A cancel or a Back says nothing about why, so it gets none (2026-12-11).
 */
export function paperReasonAfter(outcome: EsignOutcome): PaperFallbackReason | null {
  if (outcome === "expired") return "otp-not-received";
  if (outcome === "pending" || outcome === "not-recorded") return "server-not-responding";
  return null;
}
