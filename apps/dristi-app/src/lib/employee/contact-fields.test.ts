import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isContactListRef } from "./contact-fields";

describe("isContactListRef", () => {
  it("knows the mobile and email lists of an accused, a representative and a witness", () => {
    for (const ref of ["ACC-6[0]", "ACC-7[1]", "ACC-16[0]", "ACC-17[2]", "WIT-5[0]", "WIT-6[0]"]) {
      assert.equal(isContactListRef(ref), true, ref);
    }
  });

  it("does not take other lists for contacts", () => {
    for (const ref of ["ACC-8[0]", "ADV-2[0]", "LIT-3[0]", "JUR-7"]) {
      assert.equal(isContactListRef(ref), false, ref);
    }
  });
});
