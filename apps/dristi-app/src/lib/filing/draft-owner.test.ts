import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { listsFor } from "./data/indexeddb";

describe("which drafts an account lists in a shared browser", () => {
  it("lists a draft for the account that saved it, however the number is written", () => {
    assert.equal(listsFor("+919876543210", "9876543210"), true);
  });

  it("hides a draft another account saved", () => {
    assert.equal(listsFor("+919876543210", "+919000000000"), false);
  });

  it("hides every claimed draft when no one is signed in", () => {
    assert.equal(listsFor("+919876543210", null), false);
  });

  it("lists a draft no account has claimed (older saves, samples) for everyone", () => {
    assert.equal(listsFor(undefined, "+919000000000"), true);
    assert.equal(listsFor(undefined, null), true);
  });
});
