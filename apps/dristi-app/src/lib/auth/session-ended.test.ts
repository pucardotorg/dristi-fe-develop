import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ApiError } from "@/lib/api";

import { isSessionEndedError, safeReturnPath, signInAgainPath } from "./session-ended";

function httpError(status: number, code?: string) {
  return new ApiError({ kind: "http", status, message: "refused", code: code ?? null });
}

const CASE_CALL = { method: "GET", path: "cases/abc" } as const;

describe("isSessionEndedError", () => {
  it("is a 401 on an ordinary call", () => {
    assert.equal(isSessionEndedError(httpError(401), CASE_CALL), true);
  });

  it("is E00102 or E00103 whatever the status", () => {
    assert.equal(isSessionEndedError(httpError(403, "E00102"), CASE_CALL), true);
    assert.equal(isSessionEndedError(httpError(403, "E00103"), CASE_CALL), true);
    assert.equal(isSessionEndedError(httpError(401, "E00102"), CASE_CALL), true);
  });

  it("is not a plain 403 or no permission (E00104)", () => {
    assert.equal(isSessionEndedError(httpError(403), CASE_CALL), false);
    assert.equal(isSessionEndedError(httpError(403, "E00104"), CASE_CALL), false);
  });

  it("is not a wrong password, code or a sign-out", () => {
    const err = httpError(401, "E00103");
    assert.equal(isSessionEndedError(err, { method: "POST", path: "sessions" }), false);
    assert.equal(isSessionEndedError(err, { method: "DELETE", path: "sessions" }), false);
    assert.equal(isSessionEndedError(err, { method: "POST", path: "users" }), false);
    assert.equal(isSessionEndedError(err, { method: "POST", path: "auth/otp/request" }), false);
  });

  it("still counts the signed-in account's own calls", () => {
    assert.equal(isSessionEndedError(httpError(401), { method: "GET", path: "users/me" }), true);
  });

  it("is not a network failure or something that isn't an API error", () => {
    const offline = new ApiError({ kind: "network", message: "offline" });
    assert.equal(isSessionEndedError(offline, CASE_CALL), false);
    assert.equal(isSessionEndedError(new Error("x"), CASE_CALL), false);
  });
});

describe("safeReturnPath", () => {
  it("keeps a path on this site, with its query", () => {
    assert.equal(safeReturnPath("/filings/d-1?step=sign"), "/filings/d-1?step=sign");
  });

  it("refuses other sites and anything that isn't a path", () => {
    for (const value of [
      "//evil.example",
      "/\\evil.example",
      "https://evil.example",
      "javascript:alert(1)",
      "filings",
      "/\t/evil.example",
      "",
      null,
      undefined,
    ]) {
      assert.equal(safeReturnPath(value), null, String(value));
    }
  });

  it("refuses the sign-in page itself", () => {
    assert.equal(safeReturnPath("/citizen"), null);
    assert.equal(safeReturnPath("/citizen?next=/home"), null);
  });
});

describe("signInAgainPath", () => {
  it("points the sign-in back at the page", () => {
    assert.equal(
      signInAgainPath("/filings/d-1?step=sign"),
      "/citizen?next=%2Ffilings%2Fd-1%3Fstep%3Dsign",
    );
  });

  it("is the plain sign-in when the page can't be returned to", () => {
    assert.equal(signInAgainPath("//evil.example"), "/citizen");
  });
});
