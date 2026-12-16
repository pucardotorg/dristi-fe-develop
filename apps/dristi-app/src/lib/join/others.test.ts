import assert from "node:assert/strict";
import { test } from "node:test";

import { foldNames, splitOthersTail } from "./others";

test("up to four names are all named", () => {
  assert.deepEqual(foldNames(["A"]), { named: ["A"], others: [] });
  assert.deepEqual(foldNames(["A", "B", "C", "D"]), { named: ["A", "B", "C", "D"], others: [] });
});

test("five or more fold after the first three", () => {
  assert.deepEqual(foldNames(["A", "B", "C", "D", "E", "F", "G"]), {
    named: ["A", "B", "C"],
    others: ["D", "E", "F", "G"],
  });
});

test("the title's others tail is found for one or many", () => {
  assert.deepEqual(splitOthersTail("Bank vs Rajan and 1 other"), {
    lead: "Bank vs Rajan",
    count: 1,
  });
  assert.deepEqual(splitOthersTail("Bank vs Rajan and 6 others"), {
    lead: "Bank vs Rajan",
    count: 6,
  });
  assert.equal(splitOthersTail("Bank vs Rajan"), null);
});
