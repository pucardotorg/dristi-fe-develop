import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { canSeeAccessCode, maskAccessCode } from "./access-code";

describe("canSeeAccessCode", () => {
  it("shows it to an advocate on the vakalatnama", () => {
    assert.equal(
      canSeeAccessCode({ reader: "advocate", profile: "advocate", access: "vakalatnama" }),
      true,
    );
  });

  it("hides it from an advocate with office access only", () => {
    assert.equal(
      canSeeAccessCode({ reader: "advocate", profile: "advocate", access: "office" }),
      false,
    );
  });

  it("hides it from the clerk profile", () => {
    assert.equal(
      canSeeAccessCode({ reader: "advocate", profile: "clerk", access: "vakalatnama" }),
      false,
    );
  });

  it("shows it to a litigant, who is a party to the case", () => {
    assert.equal(
      canSeeAccessCode({ reader: "advocate", profile: "litigant", access: "office" }),
      true,
    );
  });

  it("shows it to court staff, whatever the bar profile underneath", () => {
    assert.equal(canSeeAccessCode({ reader: "court", profile: "clerk", access: "office" }), true);
  });
});

describe("maskAccessCode", () => {
  it("keeps the code's length", () => {
    assert.equal(maskAccessCode("472905"), "••••••");
  });
});
