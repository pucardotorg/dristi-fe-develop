import { describe, it } from "node:test";
import assert from "node:assert/strict";

import type { LifecycleApplication } from "@/lib/applications/lifecycle";
import { applicationRun, groupOfPart } from "./application-run";

function app(patch: Partial<LifecycleApplication> = {}): LifecycleApplication {
  return {
    id: "app-1",
    caseId: "case-1",
    type: "add-witness",
    typeLabel: "Application for adding witnesses",
    side: "complainant",
    status: "pending-decision",
    createdBy: "advocate",
    createdByName: "Anjali Parmar",
    onBehalfOf: "Sunil Varghese",
    createdOn: "2026-08-10",
    updatedOn: "2026-08-10",
    form: {},
    documents: [],
    history: [],
    ...patch,
  };
}

const order = (key: string) => ({
  key,
  id: `ORD-${key}`,
  title: "Order of the day",
  text: "",
  signedOn: "2026-11-05",
  summary: "",
});

describe("application run", () => {
  it("reads application, attached, objection, then orders oldest first", () => {
    const objection = app({ id: "obj-1", objectionToId: "app-1" });
    const main = app({ objectionId: "obj-1", orders: [order("a"), order("b")] });
    const run = applicationRun(main, [main, objection], ["witnesses.pdf"]);
    assert.deepEqual(
      run.map((item) => item.id),
      ["application", "attachment-0", "objection", "order-a", "order-b"],
    );
    assert.deepEqual(
      run.map((item) => groupOfPart(item.part)),
      [undefined, "attached", "objection", "orders", "orders"],
    );
  });

  it("gives an onboarded application its objection place even with none filed", () => {
    const run = applicationRun(app({ onboardedOn: "2026-10-14" }), [], []);
    assert.equal(run[1].part.kind, "no-objection");
  });

  it("is the application alone before anything is linked", () => {
    assert.equal(applicationRun(app(), [], []).length, 1);
  });

  it("falls back to the closing order when no orders were recorded", () => {
    const run = applicationRun(
      app({ linkedOrder: { id: "ORD-9", kind: "accept", text: "", signedOn: "2026-11-23" } }),
      [],
      [],
    );
    assert.equal(run[run.length - 1].part.kind, "linked-order");
  });
});
