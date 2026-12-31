import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { CASES } from "./fixtures";
import {
  diaryEntries,
  orderKindFilters,
  orderStateType,
  ordersFile,
  ordersForReader,
  unfinishedOrderStage,
  type OrderRecord,
} from "./orders";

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

describe("ordersForReader", () => {
  /* Only id, status and date are read by ordersForReader, so the rest of
     the record is left out. */
  const order = (id: string, status: OrderRecord["status"], issuedOn: string) =>
    ({ id, status, issuedOn }) as OrderRecord;
  const all = [
    order("published-old", "published", "2025-01-01"),
    order("signing", "pending-signature", "2026-01-05"),
    order("published-new", "published", "2026-07-02"),
    order("draft", "draft-in-progress", "2026-08-19"),
  ];

  it("shows a party published orders only, newest first", () => {
    assert.deepEqual(
      ordersForReader(all, "advocate").map((item) => item.id),
      ["published-new", "published-old"],
    );
  });

  it("shows court staff drafts and pending signature first", () => {
    assert.deepEqual(
      ordersForReader(all, "court").map((item) => item.id),
      ["draft", "signing", "published-new", "published-old"],
    );
  });
});

describe("unfinishedOrderStage", () => {
  it("sends a draft to drafting and a pending order to signing", () => {
    assert.equal(unfinishedOrderStage({ status: "draft-in-progress" }), "drafting");
    assert.equal(unfinishedOrderStage({ status: "pending-signature" }), "awaiting-signature");
    assert.equal(unfinishedOrderStage({ status: "published" }), null);
  });
});

describe("diaryEntries", () => {
  /* Only the fields diaryEntries reads or copies are set. */
  const order = (id: string, extra: Partial<OrderRecord>) =>
    ({ id, kind: "order", status: "published", issuedOn: "2025-08-04", ...extra }) as OrderRecord;
  const orders = [
    order("normal", {}),
    order("roznama-type", { startedFrom: "hearing" }),
    order("draft", { status: "draft-in-progress" }),
    order("notice", { kind: "notification" }),
  ];

  it("gives Gujarat one Roznama per published normal order", () => {
    const entries = diaryEntries(orders, "gujarat");
    assert.deepEqual(
      entries.map((entry) => [entry.id, entry.kind, entry.title]),
      [["normal-roznama", "diary-entry", "Roznama - 4 August 2025"]],
    );
  });

  it("gives other states none, and offers the kind only in Gujarat", () => {
    assert.deepEqual(diaryEntries(orders, "kerala"), []);
    assert.deepEqual(diaryEntries(orders, "punjab-haryana"), []);
    assert.ok(orderKindFilters("gujarat").some((item) => item.id === "diary-entry"));
    assert.ok(!orderKindFilters("kerala").some((item) => item.id === "diary-entry"));
  });
});

describe("featured case's unfinished orders", () => {
  it("ties the order pending signature to its own page in Pending orders", () => {
    const record = CASES.find((each) => each.id === "c-1001");
    assert.ok(record);
    const pending = ordersFile(record).orders.filter(
      (order) => order.status === "pending-signature",
    );
    assert.deepEqual(
      pending.map((order) => order.pendingOrderKey),
      ["h-241"],
    );
  });
});
