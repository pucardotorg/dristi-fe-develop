import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  hearingBusinessGap,
  noBusinessReasons,
  reasonsFromAttendance,
  withReasons,
} from "./hearing-business";
import type { Appearance } from "./order-draft";

function person(
  id: string,
  side: Appearance["side"],
  kind: Appearance["kind"] = "party",
): Appearance {
  return { id, name: id, role: id, side, kind, party: id };
}

const ROLL = [
  person("complainant", "complainant"),
  person("complainant-counsel", "complainant", "counsel"),
  person("complainant-poa-1", "complainant", "poa"),
  person("accused", "accused"),
];
const ACCUSED_ABSENT = { complainant: "present", accused: "absent" } as const;

describe("reasonsFromAttendance", () => {
  it("counts a party or their advocate, not a PoA holder", () => {
    assert.deepEqual(reasonsFromAttendance(ROLL, ACCUSED_ABSENT), ["accused-absent"]);
    assert.deepEqual(reasonsFromAttendance(ROLL, { "complainant-counsel": "absent" }), [
      "complainant-absent",
    ]);
    assert.deepEqual(reasonsFromAttendance(ROLL, { "complainant-poa-1": "absent" }), []);
    assert.deepEqual(reasonsFromAttendance(ROLL, { accused: "not-required" }), []);
  });
});

describe("noBusinessReasons", () => {
  it("follows attendance until a person changes it", () => {
    assert.deepEqual(noBusinessReasons({ done: false }, ROLL, ACCUSED_ABSENT), [
      { id: "accused-absent", fromAttendance: true },
    ]);
    assert.deepEqual(noBusinessReasons({ done: false }, ROLL, { accused: "present" }), []);
  });

  it("keeps a removed reason off, and one put back as the person's own", () => {
    const removed = withReasons({ done: false }, [], ROLL, ACCUSED_ABSENT);
    assert.deepEqual(noBusinessReasons(removed, ROLL, ACCUSED_ABSENT), []);
    const back = withReasons(removed, ["accused-absent"], ROLL, ACCUSED_ABSENT);
    assert.deepEqual(noBusinessReasons(back, ROLL, ACCUSED_ABSENT), [
      { id: "accused-absent", fromAttendance: false },
    ]);
  });

  it("adds a person's reason beside attendance's without claiming it", () => {
    const both = withReasons(
      { done: false },
      ["accused-absent", "process-awaited"],
      ROLL,
      ACCUSED_ABSENT,
    );
    assert.deepEqual(noBusinessReasons(both, ROLL, ACCUSED_ABSENT), [
      { id: "process-awaited", fromAttendance: false },
      { id: "accused-absent", fromAttendance: true },
    ]);
  });
});

describe("hearingBusinessGap", () => {
  it("needs an answer, and nothing more when business was done", () => {
    assert.equal(hearingBusinessGap(undefined, ROLL, {}), "answer");
    assert.equal(hearingBusinessGap({ done: true }, ROLL, {}), null);
  });

  it("needs a reason when none was done, which attendance can give", () => {
    assert.equal(hearingBusinessGap({ done: false }, ROLL, {}), "reasons");
    assert.equal(hearingBusinessGap({ done: false }, ROLL, ACCUSED_ABSENT), null);
  });

  it("needs details only for Other", () => {
    assert.equal(hearingBusinessGap({ done: false, chosen: ["other"] }, ROLL, {}), "details");
    assert.equal(
      hearingBusinessGap({ done: false, chosen: ["other"], details: "  " }, ROLL, {}),
      "details",
    );
    assert.equal(
      hearingBusinessGap({ done: false, chosen: ["other"], details: "Strike" }, ROLL, {}),
      null,
    );
  });
});
