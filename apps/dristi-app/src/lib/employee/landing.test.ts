import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { landingAfterSignIn } from "./landing";

describe("landingAfterSignIn", () => {
  it("lands on Today's hearings while hearings are on", () => {
    assert.equal(landingAfterSignIn("magistrate", true), "/employee/hearings");
    assert.equal(landingAfterSignIn("scrutiny-officer", true), "/employee/hearings");
    assert.equal(landingAfterSignIn("post-officer", true), "/employee/sign-process");
  });

  it("with hearings off, lands the scrutiny officer on their queue and the bench on All cases", () => {
    assert.equal(landingAfterSignIn("scrutiny-officer", false), "/employee/scrutiny");
    assert.equal(landingAfterSignIn("magistrate", false), "/employee/cases");
  });
});
