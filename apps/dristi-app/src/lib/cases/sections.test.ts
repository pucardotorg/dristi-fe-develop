import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { orderHref } from "./sections";

describe("orderHref", () => {
  it("opens over the Orders tab by default", () => {
    assert.equal(orderHref("c-1", "o-9"), "/cases/c-1?section=orders-and-notifications&order=o-9");
  });

  it("opens over the tab it is given, so closing leaves the reader there", () => {
    assert.equal(
      orderHref("c-1", "o-9", "notice-process-status"),
      "/cases/c-1?section=notice-process-status&order=o-9",
    );
  });

  it("joins Overview's bare address with a question mark", () => {
    assert.equal(orderHref("c-1", "o-9", "overview"), "/cases/c-1?order=o-9");
  });
});
