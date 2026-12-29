import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { printedValue } from "./filed-value";

describe("printedValue", () => {
  it("prints a filed date with the month's name", () => {
    assert.equal(printedValue("CHQ-1[0]", "2025-01-15"), "15 January 2025");
  });

  it("prints a filed amount in rupees, grouped the Indian way", () => {
    assert.match(printedValue("CHQ-2[0]", 450000) ?? "", /^₹4,50,000/);
    assert.match(printedValue("LDN-11[1]", 25000) ?? "", /^₹25,000/);
  });

  it("leaves any other value to the caller", () => {
    assert.equal(printedValue("LIT-5[0]", 42), null);
    assert.equal(printedValue("LIT-4[0]", "Asha"), null);
    assert.equal(printedValue("CHQ-3[0]", "123456"), null);
  });
});
