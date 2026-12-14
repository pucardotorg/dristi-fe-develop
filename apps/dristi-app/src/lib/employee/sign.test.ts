import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DEFAULT_SIGN_KIND, SIGN_HREF, signKindFrom, signKindHref, SIGN_KINDS } from "./sign";

describe("sign kinds", () => {
  it("are forms, bail bonds, witness deposition and evidence, in that order", () => {
    assert.deepEqual(
      SIGN_KINDS.map((kind) => kind.id),
      ["forms", "bail-bonds", "deposition", "evidence"],
    );
  });

  it("read a kind off the query, falling back to the first", () => {
    assert.equal(signKindFrom("evidence"), "evidence");
    assert.equal(signKindFrom("nope"), DEFAULT_SIGN_KIND);
    assert.equal(signKindFrom(undefined), DEFAULT_SIGN_KIND);
  });

  it("link the first kind to the bare screen and the rest by query", () => {
    assert.equal(signKindHref("forms"), SIGN_HREF);
    assert.equal(signKindHref("bail-bonds"), `${SIGN_HREF}?kind=bail-bonds`);
  });
});
