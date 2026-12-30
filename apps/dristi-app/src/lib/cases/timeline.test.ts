import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { CASES, FIXTURE_TODAY } from "./fixtures";
import { caseTimelineModel } from "./timeline";

const NOW = new Date(`${FIXTURE_TODAY}T23:59:59`).getTime();

function labels(caseId: string): string[] {
  const record = CASES.find((item) => item.id === caseId);
  assert.ok(record, `fixture ${caseId} exists`);
  return caseTimelineModel(record, NOW).days.flatMap((day) =>
    day.events.map((event) => event.label),
  );
}

describe("caseTimelineModel names updates from the event catalogue", () => {
  it("uses the catalogue's names on the featured case", () => {
    const names = labels("c-1001");
    for (const name of [
      "Case Filed",
      "Cognizance Taken",
      "Summons Issued",
      "Accused Anand Traders Joined Case",
      "Application - Production of documents filed",
      "Documents Submitted by Complainant",
      "Order Issued - Application action",
    ]) {
      assert.ok(names.includes(name), `has "${name}"`);
    }
  });

  it("drops the made-up filing line on every case", () => {
    for (const record of CASES) {
      const names = caseTimelineModel(record, NOW).days.flatMap((day) =>
        day.events.map((event) => event.label),
      );
      assert.ok(!names.some((name) => name.startsWith("Complaint filed and registered")));
      assert.ok(!names.includes("Case disposed"));
    }
  });
});
