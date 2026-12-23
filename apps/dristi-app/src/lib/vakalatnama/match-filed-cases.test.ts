import assert from "node:assert/strict";
import { test } from "node:test";

import { matchFiledCases } from "./match-filed-cases";

const cases = [
  { caseNumber: "KL-000482-2025", title: "Sunil Varghese vs M. Raghavan", court: "A" },
  { caseNumber: "KL-001139-2024", title: "Sunil Varghese vs Sunrise Traders", court: "B" },
];
const gujarat = (text: string) => text.replace("KL-", "GJ-").replace("Varghese", "Rathod");
const numbers = (query: string) => matchFiledCases(cases, query, gujarat).map((c) => c.caseNumber);

test("finds a case by the number the court's screen shows", () => {
  assert.deepEqual(numbers("gj-001139"), ["KL-001139-2024"]);
});

test("finds a case by a party's name, as shown", () => {
  assert.deepEqual(numbers(" sunrise "), ["KL-001139-2024"]);
  assert.equal(numbers("Rathod").length, 2);
});

test("an empty search lists every case, and an unknown one none", () => {
  assert.equal(numbers("").length, 2);
  assert.deepEqual(numbers("Meera"), []);
});
