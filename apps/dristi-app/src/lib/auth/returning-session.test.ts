import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { AuthError } from "./errors";
import { checkReturningSession } from "./returning-session";

const answers = async () => ({ role: "LITIGANT" });
const fails = (error: unknown) => async () => {
  throw error;
};

describe("checkReturningSession", () => {
  it("is signed out without the hint, and does not ask the backend", async () => {
    let asked = false;
    const result = await checkReturningSession({
      hasHint: false,
      trustHint: false,
      getCurrentAccount: async () => {
        asked = true;
      },
    });
    assert.equal(result, "signed-out");
    assert.equal(asked, false);
  });

  it("is valid when the backend still knows the person", async () => {
    const result = await checkReturningSession({
      hasHint: true,
      trustHint: false,
      getCurrentAccount: answers,
    });
    assert.equal(result, "valid");
  });

  it("is expired when the backend says the session is gone", async () => {
    const result = await checkReturningSession({
      hasHint: true,
      trustHint: false,
      getCurrentAccount: fails(new AuthError("session-expired")),
    });
    assert.equal(result, "expired");
  });

  it("is unknown when the backend cannot be reached, so nobody is signed out by an outage", async () => {
    const unavailable = await checkReturningSession({
      hasHint: true,
      trustHint: false,
      getCurrentAccount: fails(new AuthError("unavailable")),
    });
    const thrown = await checkReturningSession({
      hasHint: true,
      trustHint: false,
      getCurrentAccount: fails(new Error("network")),
    });
    assert.equal(unavailable, "unknown");
    assert.equal(thrown, "unknown");
  });

  it("takes the hint as it stands in the sandbox, whose session does not survive a reload", async () => {
    const result = await checkReturningSession({
      hasHint: true,
      trustHint: true,
      getCurrentAccount: fails(new AuthError("session-expired")),
    });
    assert.equal(result, "valid");
  });
});
