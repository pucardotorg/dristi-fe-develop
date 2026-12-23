import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { defaultOrderType, orderTypeLabel, orderTypeOf } from "./order-type";

const GUJARAT = { alternative: "Roznama", companion: null };
const KERALA = { alternative: null, companion: null };

describe("orderTypeLabel", () => {
  it("calls the regular type Normal, as OTY-01 does", () => {
    assert.equal(orderTypeLabel("regular", GUJARAT), "Normal");
    assert.equal(orderTypeLabel("regular", KERALA), "Normal");
  });

  it("uses the state's own name for the other type", () => {
    assert.equal(orderTypeLabel("alternative", GUJARAT), "Roznama");
  });
});

describe("orderTypeOf", () => {
  it("preselects the other type for a hearing's order (OTY-03)", () => {
    assert.equal(defaultOrderType("h-254"), "alternative");
    assert.equal(orderTypeOf(undefined, "h-254", GUJARAT), "alternative");
  });

  it("is Normal for a cognizance order and where the state has no choice", () => {
    assert.equal(orderTypeOf(undefined, "cognizance:c-1", GUJARAT), "regular");
    assert.equal(orderTypeOf({ orderType: "alternative" }, "h-254", KERALA), "regular");
  });
});
