import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ApiError } from "@/lib/api";
import { DscAgentError } from "@/lib/esign/dsc-agent";
import { DscTimeoutError } from "@/lib/esign/dsc-device";
import type { EsignTransaction, SigningRequest } from "@/lib/esign/types";

import {
  canResume,
  dscProblemOf,
  clockTime,
  nextMinute,
  ownAttemptOpensAt,
  problemOfStart,
  runDscAttempt,
  type DscProblem,
  type DscProgress,
  type DscResult,
  type DscStep,
} from "./dsc-signing";

const http = (status: number, code?: string) =>
  new ApiError({ kind: "http", status, message: "", code });
const offline = new ApiError({ kind: "network", message: "" });

/** The case by its name alone: "app", "verify", "session-ended". */
function named(problem: DscProblem): string {
  if (problem.kind === "notice") return problem.notice;
  return problem.kind === "outcome" ? problem.outcome : problem.reason;
}
const caseOf = (error: unknown, step: DscStep) => named(dscProblemOf(error, step));

describe("dscProblemOf", () => {
  it("says DSC signing is off when it could not be opened", () => {
    for (const code of ["E03028", "E03026", "E03008", "E03006", "E03007", "E03009", "E03010"]) {
      assert.equal(caseOf(http(502, code), "starting"), "off", code);
    }
    assert.equal(caseOf(http(503), "starting"), "off");
  });

  it("keeps the reasons that are not about the DSC as they are", () => {
    assert.equal(caseOf(http(403, "E03005"), "starting"), "not-permitted");
    assert.equal(caseOf(http(409, "E03011"), "starting"), "in-progress");
    assert.equal(caseOf(offline, "starting"), "unreachable");
    assert.equal(caseOf(http(401), "saving"), "session-ended");
  });

  it("tells a blocked browser from an app that is not running", () => {
    const unreachable = new DscAgentError({ kind: "unreachable" });
    const by = (access: "granted" | "denied" | "prompt" | "unknown") =>
      named(dscProblemOf(unreachable, "signing", { access }));
    assert.equal(by("granted"), "app");
    assert.equal(by("unknown"), "app");
    assert.equal(by("denied"), "browser");
    // Asked, and the question was closed without an answer.
    assert.equal(by("prompt"), "browser");
  });

  it("reads the signing app's own failures", () => {
    const failed = (message: string) => new DscAgentError({ kind: "failed", message });
    assert.equal(caseOf(failed("No DSC token detected"), "signing"), "token");
    assert.equal(caseOf(failed("CKR_GENERAL_ERROR"), "signing"), "verify");
    assert.equal(caseOf(new DscAgentError({ kind: "bad-address" }), "signing"), "setup");
    assert.equal(caseOf(new DscTimeoutError(), "signing"), "slow");
  });

  it("splits a refused signature from one that only has to be sent again", () => {
    for (const code of ["E03029", "E03030", "E03031", "E03014", "E03016", "E03007", "E03021"]) {
      assert.equal(caseOf(http(502, code), "saving"), "verify", code);
    }
    assert.equal(caseOf(http(403, "E03032"), "saving"), "cert");
    assert.equal(caseOf(http(500), "saving"), "save");
    assert.equal(caseOf(offline, "saving"), "save");
    assert.equal(caseOf(new Error("unreadable answer"), "saving"), "save");
    assert.equal(caseOf(http(413), "saving"), "setup");
  });

  it("says the complaint changed when the signature is on an old copy", () => {
    assert.equal(caseOf(http(400, "E07038"), "recording"), "changed");
    // Returned to draft while this person signed: not out for signature any more.
    assert.equal(caseOf(http(409, "E07004"), "recording"), "changed");
    assert.equal(caseOf(http(500), "recording"), "save");
  });
});

it("an attempt that doesn't come back as a DSC one is a setup problem", () => {
  assert.equal(named(problemOfStart("redirect")), "setup");
  assert.equal(named(problemOfStart("bad-provider")), "setup");
  assert.equal(named(problemOfStart("already-signed")), "already-signed");
});

describe("ownAttemptOpensAt", () => {
  const now = new Date("2026-12-29T10:00:00Z");
  const attempt = {
    transactionId: "txn-1",
    startedAt: "2026-12-29T09:55:00Z",
    expiresAt: "2026-12-29T10:10:00Z",
  };

  it("names when the backend lets go of the person's own attempt, not when it expires", () => {
    const at = ownAttemptOpensAt(http(403, "E03005"), [null, attempt], now);
    assert.equal(at?.toISOString(), "2026-12-29T10:20:00.000Z");
    // Expired a minute ago, and still held: the clean-up has not come round yet.
    const expired = { ...attempt, expiresAt: "2026-12-29T09:59:00Z" };
    const held = ownAttemptOpensAt(http(403, "E03005"), [expired], now);
    assert.equal(held?.toISOString(), "2026-12-29T10:09:00.000Z");
  });

  it("doesn't blame an attempt that is over, or was never made", () => {
    const over = { ...attempt, expiresAt: "2026-12-29T09:49:00Z" };
    assert.equal(ownAttemptOpensAt(http(403, "E03005"), [over, undefined], now), null);
    assert.equal(ownAttemptOpensAt(http(403, "E03005"), [], now), null);
    assert.equal(ownAttemptOpensAt(http(502), [attempt], now), null);
  });

  it("waits only the first 30 seconds once the backend lets a person start over", () => {
    const error = http(409, "E03011");
    const fresh = { ...attempt, startedAt: "2026-12-29T09:59:50Z" };
    const at = ownAttemptOpensAt(error, [fresh], now);
    assert.equal(at?.toISOString(), "2026-12-29T10:00:20.000Z");
    // Older than that, the attempt in progress is someone else's.
    assert.equal(ownAttemptOpensAt(error, [attempt], now), null);
  });
});

it("never names a time that has already come", () => {
  const at = (time: string) => nextMinute(new Date(time)).toISOString();
  assert.equal(at("2026-12-29T10:32:01Z"), "2026-12-29T10:33:00.000Z");
  assert.equal(at("2026-12-29T10:32:00Z"), "2026-12-29T10:32:00.000Z");
});

it("the time is said the way each language says it", () => {
  const at = (hour: number) => new Date(2026, 11, 29, hour, 52);
  assert.match(clockTime(at(16), "en"), /^4:52\s?pm$/i);
  assert.equal(clockTime(at(16), "hi"), "शाम 4:52");
  assert.equal(clockTime(at(9), "hi"), "सुबह 9:52");
});

describe("runDscAttempt", () => {
  const request: SigningRequest = {
    transactionId: "txn-1",
    expiresAt: "2026-12-29T10:15:00Z",
    url: "http://localhost:1620/sign",
    method: "POST",
    fields: { digest: "ab", transaction_id: "txn-1" },
    completion: "CLIENT_SIGNATURE",
  };
  const start: DscProgress = { attempt: { caseId: "case-1", request, participantId: "p-1" } };
  const transaction = (patch: Partial<EsignTransaction> = {}): EsignTransaction => ({
    transactionId: "txn-1",
    status: "SUCCESS",
    entityType: "CASE_FILING",
    entityId: "case-1",
    sourceFileId: "file-s",
    signedFileId: "file-signed",
    failureCode: null,
    failureMessage: null,
    ...patch,
  });

  /** Stand-ins for the signing app, the e-sign API and the case, recording calls in order. */
  function fakes({
    agentError,
    completeError,
    completed = transaction(),
    later = [],
    recordError,
  }: {
    agentError?: unknown;
    completeError?: unknown;
    completed?: EsignTransaction;
    /** What reading the attempt answers, one after another. */
    later?: EsignTransaction[];
    recordError?: unknown;
  } = {}) {
    const calls: string[] = [];
    const reads = [...later];
    return {
      calls,
      deps: {
        esign: {
          async signWithDscAgent(r: SigningRequest) {
            calls.push(`agent:${r.transactionId}`);
            if (agentError) throw agentError;
            return "PKCS7";
          },
          async completeSigning(id: string, pkcs7: string) {
            calls.push(`complete:${id}:${pkcs7}`);
            if (completeError) throw completeError;
            return completed;
          },
          async getTransaction() {
            calls.push("read");
            return reads.shift() ?? transaction({ status: "SIGNING", signedFileId: null });
          },
        },
        record: async (attempt: DscProgress["attempt"], fileId: string) => {
          calls.push(`record:${attempt.caseId}:${attempt.participantId}:${fileId}`);
          if (recordError) throw recordError;
        },
        pause: async () => {},
      },
    };
  }
  /** What stopped it, and what a next try goes on from. */
  function stopped(result: DscResult) {
    assert.ok(result.kind === "problem");
    return { problem: named(result.problem), progress: result.progress };
  }

  it("signs on this computer, stores it on the backend, then records it on the case", async () => {
    const { deps, calls } = fakes();
    assert.deepEqual(await runDscAttempt(start, deps), { kind: "signed" });
    assert.deepEqual(calls, [
      "agent:txn-1",
      "complete:txn-1:PKCS7",
      "record:case-1:p-1:file-signed",
    ]);
  });

  it("keeps the backend's attempt for the next try when the app gives no signature", async () => {
    const { deps, calls } = fakes({ agentError: new DscAgentError({ kind: "unreachable" }) });
    assert.deepEqual(stopped(await runDscAttempt(start, deps)), {
      problem: "app",
      progress: start,
    });
    assert.deepEqual(calls, ["agent:txn-1"]);
  });

  it("keeps a signature that could not be sent, and sends the same one again", async () => {
    const first = fakes({ completeError: offline });
    const { problem, progress } = stopped(await runDscAttempt(start, first.deps));
    assert.equal(problem, "save");
    assert.ok(progress);
    const again = fakes();
    assert.deepEqual(await runDscAttempt(progress, again.deps), { kind: "signed" });
    assert.deepEqual(again.calls, ["complete:txn-1:PKCS7", "record:case-1:p-1:file-signed"]);
  });

  it("only records again when the signature is stored but not on the case", async () => {
    const first = fakes({ recordError: http(503) });
    const { problem, progress } = stopped(await runDscAttempt(start, first.deps));
    assert.equal(problem, "save");
    assert.ok(progress);
    const again = fakes();
    await runDscAttempt(progress, again.deps);
    assert.deepEqual(again.calls, ["record:case-1:p-1:file-signed"]);
  });

  it("counts a signature the case already has as recorded", async () => {
    const { deps } = fakes({ recordError: http(409, "E07007") });
    assert.deepEqual(await runDscAttempt(start, deps), { kind: "signed" });
  });

  it("waits for the first answer when the same signature arrives twice", async () => {
    const { deps, calls } = fakes({
      completeError: http(409, "E03011"),
      later: [transaction({ status: "SIGNING", signedFileId: null }), transaction()],
    });
    assert.deepEqual(await runDscAttempt(start, deps), { kind: "signed" });
    assert.deepEqual(calls.slice(2), ["read", "read", "record:case-1:p-1:file-signed"]);
  });

  it("starts afresh after the backend refused the signature", async () => {
    const refused = fakes({ completeError: http(403, "E03032") });
    assert.deepEqual(stopped(await runDscAttempt(start, refused.deps)), {
      problem: "cert",
      progress: null,
    });
    const failed = fakes({ completed: transaction({ status: "FAILURE", signedFileId: null }) });
    assert.deepEqual(stopped(await runDscAttempt(start, failed.deps)), {
      problem: "verify",
      progress: null,
    });
    assert.equal(failed.calls.length, 2); // nothing recorded
  });
});

describe("canResume", () => {
  const progress = (expiresAt: string, pkcs7?: string): DscProgress => ({
    attempt: {
      caseId: "c",
      participantId: "p",
      request: { transactionId: "t", expiresAt, url: "", method: "POST", fields: {} },
    },
    pkcs7,
  });
  const now = new Date("2026-12-29T10:00:00Z");

  it("goes on with an attempt the backend still holds open", () => {
    assert.equal(canResume(progress("2026-12-29T10:10:00Z"), now), true);
    assert.equal(canResume(progress("2026-12-29T10:00:30Z"), now), false);
    assert.equal(canResume(progress(""), now), false);
  });

  it("always lets a signature already made be sent", () => {
    assert.equal(canResume(progress("2026-12-29T09:00:00Z", "PKCS7"), now), true);
  });
});
