import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { signingLinkHref } from "./steps";

describe("signingLinkHref", () => {
  it("names the case, and the signatory only when given (the sandbox)", () => {
    assert.equal(signingLinkHref("case-1"), "/sign?draft=case-1");
    assert.equal(signingLinkHref("case-1", "sig-c-1"), "/sign?draft=case-1&as=sig-c-1");
  });

  it("escapes what it carries", () => {
    assert.equal(signingLinkHref("a&b"), "/sign?draft=a%26b");
  });
});
