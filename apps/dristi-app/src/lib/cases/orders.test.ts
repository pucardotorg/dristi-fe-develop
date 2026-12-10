import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { orderStateType } from "./orders";

describe("orderStateType", () => {
  it("shows no type in Kerala, which has Normal only", () => {
    assert.equal(orderStateType({}, "kerala"), null);
    assert.equal(orderStateType({ startedFrom: "hearing" }, "kerala"), null);
  });

  it("gives Gujarat Normal or Roznama", () => {
    assert.equal(orderStateType({}, "gujarat"), "caseOrders_typeNormal");
    assert.equal(orderStateType({ startedFrom: "hearing" }, "gujarat"), "caseOrders_typeRoznama");
  });

  it("gives Punjab & Haryana Normal or Zimni", () => {
    assert.equal(orderStateType({}, "punjab-haryana"), "caseOrders_typeNormal");
    assert.equal(
      orderStateType({ startedFrom: "hearing" }, "punjab-haryana"),
      "caseOrders_typeZimni",
    );
  });
});
