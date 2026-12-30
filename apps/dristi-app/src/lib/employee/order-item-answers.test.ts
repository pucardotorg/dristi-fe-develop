import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { casePeopleFor } from "./case-people";
import {
  createItemBlock,
  setItemRecipients,
  setItemValue,
  type ComposerContext,
} from "./order-composer";
import { itemSummary } from "./order-item-answers";
import type { NumberingContext } from "./order-numbering";
import type { OrderTemplateId } from "./order-templates";

const context: ComposerContext = {
  ...casePeopleFor({
    caseNumber: "ST/900/2026",
    parties: { complainant: "Sunil Varghese", accused: "Anand Traders" },
    counsel: [],
    stage: "cognizance",
  }),
  accusedJoined: true,
};

describe("itemSummary", () => {
  it("says who a process goes to and how", () => {
    const person = context.people[0];
    const block = setItemRecipients(
      createItemBlock("issue-of-summons", context),
      { person: person.id, destinations: [], channels: ["sms", "email"], policeStations: {} },
      context,
    );
    const summary = itemSummary(block, context);
    assert.deepEqual(summary?.lead, [person.name]);
    assert.deepEqual(summary?.channels, { named: ["SMS", "Email"], more: 0 });
    const all = setItemRecipients(
      block,
      {
        person: person.id,
        destinations: [],
        channels: ["sms", "email", "rpad", "police-rpad"],
        policeStations: {},
      },
      context,
    );
    assert.deepEqual(itemSummary(all, context)?.channels, { named: ["SMS", "Email"], more: 2 });
  });

  it("leaves pre-ticked channels out until someone is chosen", () => {
    const block = setItemRecipients(
      createItemBlock("issue-of-summons", context),
      { person: "", destinations: [], channels: ["sms"], policeStations: {} },
      context,
    );
    assert.equal(itemSummary(block, context), null);
  });

  it("gives an amount in rupees and never a bare party", () => {
    let block = createItemBlock("cost", context);
    block = setItemValue(block, "amount", "12500", context);
    const answers = itemSummary(block, context)?.lead ?? [];
    assert.ok(answers.includes("₹12,500"));
    assert.ok(!answers.some((answer) => /accused|complainant/i.test(answer)));
  });

  it("names the first document and counts the rest, however many there are", () => {
    const numbering: NumberingContext = {
      court: "kerala",
      numbering: { exhibits: { cheque: "Ext.P1" }, witnesses: {}, given: ["Ext.P1"], orders: {} },
      documents: ["cheque", "memo", "notice", "receipt"].map((id) => ({
        id,
        name: `The ${id}`,
        category: "original-filing",
      })),
      parties: [{ id: "sunil", name: "Sunil", role: "Complainant" }],
      holds: [],
    };
    const numbered = { ...context, numbering };
    const say = (type: OrderTemplateId, values: Record<string, string>) => {
      const summary = itemSummary(createItemBlock(type, numbered, { values }), numbered);
      return summary && [summary.lead, summary.more, summary.series, summary.unmark];
    };
    assert.deepEqual(
      say("mark-evidence", { documents: "memo,notice,receipt", sequence: "Ext.P" }),
      [["The memo"], 2, "Ext.P", false],
    );
    assert.deepEqual(say("mark-witness", { party: "sunil", sequence: "CW" }), [
      ["Sunil"],
      0,
      "CW",
      false,
    ]);
    assert.deepEqual(say("change-exhibit", { document: "cheque", change: "unmark" }), [
      ["Ext.P1", "The cheque"],
      0,
      undefined,
      true,
    ]);
    assert.equal(say("mark-evidence", { sequence: "Ext.P" }), null);

    /* With one series nothing was chosen, so it is not said. */
    const gujarat: ComposerContext = {
      ...context,
      numbering: {
        ...numbering,
        court: "gujarat",
        numbering: { exhibits: {}, witnesses: {}, given: [], orders: {} },
      },
    };
    const block = createItemBlock("mark-evidence", gujarat, { values: { documents: "memo" } });
    assert.equal(itemSummary(block, gujarat)?.series, undefined);
  });
});
