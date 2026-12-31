import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { applicationOrders } from "./application-orders";
import { applicationsRegister, type ApplicationRecord } from "./application-record";
import { applicationsFile } from "./applications";
import { FIXTURE_TODAY } from "./fixtures";
import { findPublishedOrder } from "./orders";
import { findCaseRecord } from "./party-cases";
import type { CaseRecord } from "./types";

function featured(): CaseRecord {
  const record = findCaseRecord("c-1001");
  assert.ok(record, "fixture c-1001");
  return record;
}

/** As the complainant's advocate: their own applications, at every status. */
function recordOf(id: string): ApplicationRecord {
  const { applications } = applicationsRegister(featured(), {
    viewer: { role: "advocate", side: "complainant" },
    today: FIXTURE_TODAY,
  });
  const found = applications.find((application) => application.id === id);
  assert.ok(found, id);
  return found;
}

describe("Orders on an application (APP-07, ALC-33)", () => {
  it("every order in the pack's histories is published on the case", () => {
    const record = featured();
    for (const submission of applicationsFile(record).submissions) {
      for (const step of submission.orders ?? []) {
        assert.ok(findPublishedOrder(record, step.orderId), `${submission.id}: ${step.orderId}`);
      }
    }
  });

  it("the deciding order is the linked order, and only decided applications have one", () => {
    for (const submission of applicationsFile(featured()).submissions) {
      if (!submission.orders) continue;
      const deciding = submission.orders.filter(
        (step) =>
          step.effect !== "onboarded" && step.effect !== "deferred" && step.effect !== "moved",
      );
      const decided = ["accepted", "rejected", "dismissed"].includes(submission.status);
      assert.equal(deciding.length, decided ? 1 : 0, submission.id);
      if (decided) assert.equal(deciding[0].orderId, submission.linkedOrder?.id, submission.id);
    }
  });

  it("lists them oldest first, each with what it did, the deciding one marked", () => {
    const orders = applicationOrders(featured(), recordOf("sub-1001-summon-bank"));
    assert.deepEqual(
      orders.map((order) => [order.issuedOn, order.effect, order.date, order.deciding]),
      [
        ["2026-07-22", "onboarded", "2026-07-24", false],
        ["2026-07-24", "accepted", undefined, true],
      ],
    );
    assert.ok(orders.every((order) => order.onFile));
  });

  it("an undecided application has no deciding order; its last order is the previous one", () => {
    const orders = applicationOrders(featured(), recordOf("sub-1001-reschedule"));
    assert.deepEqual(
      orders.map((order) => [order.effect, order.date]),
      [
        ["onboarded", "2026-08-12"],
        ["moved", "2026-08-19"],
      ],
    );
    assert.ok(orders.every((order) => !order.deciding));
  });

  it("with only the deciding order known, it is the one entry", () => {
    const application = recordOf("sub-1001-summon-bank");
    const orders = applicationOrders(featured(), {
      ...application,
      source: { ...application.source, orders: undefined },
    });
    assert.deepEqual(
      orders.map((order) => [order.orderId, order.effect, order.deciding]),
      [["KL-DUMMY-001386-2026-OR14", "accepted", true]],
    );
  });

  it("an application the court has not acted on has none", () => {
    assert.deepEqual(applicationOrders(featured(), recordOf("sub-1001-draft")), []);
  });
});
