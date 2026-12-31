/**
 * Which screen a DSC signature that did not go through gets. Signing itself is
 * `beginCaseEsign` and `signCaseWithDsc` (`case-esign.ts`); this only reads what they
 * reject with. The screens are named in `lib/esign/dsc-cases.ts`.
 */

import { isApiError } from "@/lib/api";
import { isDscAgentError } from "@/lib/esign/dsc-agent";
import type { DscScreen } from "@/lib/esign/dsc-cases";

/** The signing app's own words for a token that is not there (OnCourts Bulk Sign, 2026-12). */
const NO_TOKEN = /no dsc token/i;

/** E-sign switched off or not set up, or the DSC not enabled. */
const OFF_CODES = ["E03028", "E03026", "E03008"];
/** The backend won't take the certificate, and does not say why. */
const E_CERTIFICATE_REFUSED = "E03032";
/** The complaint was edited after it was opened, so the signature is on an old copy. */
const E_OLD_COPY = "E07038";
/**
 * The signature came back but could not be used: missing, damaged, not over this document,
 * too late, or for an attempt already over.
 */
const UNUSABLE_CODES = ["E03029", "E03030", "E03031", "E03014", "E03016"];

/**
 * The DSC screen for an error, or `null` when it has none and is told as any other way of
 * e-signing tells it (`esignProblemOf`). A server that is down or gave no answer is one of
 * those: it has nothing to do with the DSC, so both ways to sign say it the same way.
 */
export function dscScreenFor(error: unknown): DscScreen | null {
  if (isDscAgentError(error)) {
    const { failure } = error;
    if (failure.kind === "unreachable") return { kind: "notice", notice: "app" };
    if (failure.kind !== "failed") return null;
    return NO_TOKEN.test(failure.message)
      ? { kind: "notice", notice: "token" }
      : { kind: "outcome", outcome: "verify" };
  }
  if (!isApiError(error)) return null;
  const has = (codes: readonly string[]) => codes.some((code) => error.hasCode(code));
  if (has(OFF_CODES)) return { kind: "notice", notice: "off" };
  if (error.hasCode(E_CERTIFICATE_REFUSED)) return { kind: "outcome", outcome: "cert" };
  if (error.hasCode(E_OLD_COPY)) return { kind: "outcome", outcome: "changed" };
  if (has(UNUSABLE_CODES)) return { kind: "outcome", outcome: "verify" };
  return null;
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
