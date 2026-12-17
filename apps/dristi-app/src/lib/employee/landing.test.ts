import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { landingAfterSignIn } from "./landing";

const ALL_ON = { hearings: true, allCases: true };

describe("landingAfterSignIn", () => {
  it("lands on Today's hearings while hearings are on", () => {
    assert.equal(landingAfterSignIn("magistrate", ALL_ON), "/employee/hearings");
    assert.equal(landingAfterSignIn("scrutiny-officer", ALL_ON), "/employee/hearings");
    assert.equal(landingAfterSignIn("post-officer", ALL_ON), "/employee/sign-process");
  });

  it("with hearings off, lands the scrutiny officer on their queue and the bench on All cases", () => {
    const shown = { hearings: false, allCases: true };
    assert.equal(landingAfterSignIn("scrutiny-officer", shown), "/employee/scrutiny");
    assert.equal(landingAfterSignIn("magistrate", shown), "/employee/cases");
  });

  it("with All cases off too, lands the bench on Register cases, never on a hidden screen", () => {
    const shown = { hearings: false, allCases: false };
    assert.equal(landingAfterSignIn("magistrate", shown), "/employee/register-cases");
    assert.equal(landingAfterSignIn("bench-clerk", shown), "/employee/register-cases");
    assert.equal(landingAfterSignIn("scrutiny-officer", shown), "/employee/scrutiny");
  });
});
