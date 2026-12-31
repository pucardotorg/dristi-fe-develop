import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  dscActions,
  dscChoice,
  previewedScreen,
  SANDBOX_DSC_PREVIEWS,
  type DscOutcome,
} from "./dsc-cases";

const OUTCOMES: DscOutcome[] = [
  "slow",
  "cert",
  "wrong",
  "expired",
  "refused",
  "verify",
  "save",
  "changed",
];

describe("dscChoice", () => {
  it("leaves My DSC out on a phone or tablet", () => {
    const offered = { dscOffered: true, aadhaarOffered: true };
    assert.equal(dscChoice({ ...offered, handheld: false }), "card");
    assert.equal(dscChoice({ ...offered, handheld: true }), "none");
  });

  it("says to use a computer when a phone would be left with no way to sign", () => {
    const only = { dscOffered: true, aadhaarOffered: false };
    assert.equal(dscChoice({ ...only, handheld: true }), "needs-computer");
    assert.equal(dscChoice({ ...only, handheld: false }), "card");
  });

  it("never offers a DSC the backend doesn't", () => {
    for (const handheld of [true, false]) {
      assert.equal(dscChoice({ dscOffered: false, aadhaarOffered: false, handheld }), "none");
    }
  });
});

describe("dscActions", () => {
  it("never offers Aadhaar where the backend doesn't", () => {
    for (const outcome of OUTCOMES) {
      const actions = dscActions(outcome, false);
      assert.ok(actions.length > 0, outcome);
      assert.equal(actions.includes("aadhaar"), false, outcome);
    }
  });

  it("leads with Aadhaar for a DSC that will be refused every time", () => {
    for (const outcome of ["cert", "expired", "refused"] as const) {
      assert.equal(dscActions(outcome, true).at(-1), "aadhaar");
    }
  });

  it("doesn't offer trying again with an expired or unlicensed DSC", () => {
    for (const outcome of ["expired", "refused"] as const) {
      assert.deepEqual(dscActions(outcome, true), ["later", "aadhaar"]);
      assert.deepEqual(dscActions(outcome, false), ["later"]);
    }
  });

  it("asks only for the save when the signature is already made", () => {
    assert.deepEqual(dscActions("save", true), ["close-unsaved", "save-again"]);
  });
});

describe("previewedScreen", () => {
  it("can show every outcome", () => {
    for (const outcome of OUTCOMES) {
      assert.ok(SANDBOX_DSC_PREVIEWS.includes(outcome), outcome);
      assert.deepEqual(previewedScreen(outcome), { kind: "outcome", outcome });
    }
  });

  it("shows a notice as one, and has no screen for the window's own states", () => {
    assert.deepEqual(previewedScreen("token"), { kind: "notice", notice: "token" });
    for (const state of ["none", "first", "long", "phone"] as const) {
      assert.equal(previewedScreen(state), null, state);
    }
  });
});
