import assert from "node:assert/strict";
import { test } from "node:test";

import {
  STEP_ORDER,
  choices,
  copyFor,
  helpFor,
  helpPanel,
  papers,
  pick,
  summaryFieldsFor,
  type Copy,
} from "./content";

const lines: Copy[] = [
  papers.heading,
  papers.body,
  ...choices.cards.flatMap((card) => [
    card.title,
    card.summary,
    card.detail,
    ...("note" in card && card.note ? [card.note] : []),
  ]),
];

test("a PSS Act walkthrough never speaks of a cheque", () => {
  for (const locale of ["en", "hi"] as const) {
    const cheque = locale === "en" ? /cheque|138/i : /चेक|138/;
    for (const line of lines) {
      const said = pick(copyFor(line, "pss25"), locale);
      assert.doesNotMatch(said, cheque);
      assert.doesNotMatch(said, /^onboarding_/);
    }
    for (const step of STEP_ORDER) {
      for (const { q, a } of helpFor(step, "pss25")) {
        assert.doesNotMatch(`${pick(q, locale)} ${pick(a, locale)}`, cheque);
      }
    }
  }
  assert.ok(!summaryFieldsFor("pss25").some(({ key }) => /chequeNumber|chequeDate/.test(key)));
});

test("a Section 138 walkthrough keeps its own words", () => {
  for (const line of lines) assert.equal(copyFor(line, "s138"), line);
  for (const step of STEP_ORDER) assert.equal(helpFor(step, "s138"), helpPanel[step]);
});
