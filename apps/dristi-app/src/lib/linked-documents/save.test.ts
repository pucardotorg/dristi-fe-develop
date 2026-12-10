import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { fileNameOf } from "./save";

describe("linked documents: saving", () => {
  it("names the file after the document, without characters disks refuse", () => {
    assert.equal(
      fileNameOf("Order: Order of the day - 5/11/2026"),
      "Order- Order of the day - 5-11-2026",
    );
    assert.equal(fileNameOf("  "), "document");
  });
});
