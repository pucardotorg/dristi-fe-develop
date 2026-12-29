import { describe, it, test } from "node:test";
import assert from "node:assert/strict";

import { blankComplainant, blankNotice, createBlankDraft } from "@/lib/filing/blank";

import { complainantSummaries, complainantSummary, noticeSummaries } from "./derive";

/**
 * Preview must list every complainant and every demand notice, not just the first — a
 * filing can carry co-complainants and more than one notice (issue #60).
 */

test("complainantSummaries returns one entry per complainant, labelled in order", () => {
  const draft = createBlankDraft("draft-complainants");
  draft.complainants = [
    { ...blankComplainant(), id: "c1", type: "individual", name: "Asha" },
    { ...blankComplainant(), id: "c2", type: "individual", name: "Biju" },
  ];

  const summaries = complainantSummaries(draft);

  assert.equal(summaries.length, 2);
  assert.deepEqual(
    summaries.map((c) => c.key),
    ["c1", "c2"],
  );
  assert.deepEqual(
    summaries.map((c) => c.label),
    ["Complainant 1", "Complainant 2"],
  );
  assert.deepEqual(
    summaries.map((c) => c.name),
    ["Asha", "Biju"],
  );
});

test("noticeSummaries returns one entry per demand notice, labelled in order", () => {
  const draft = createBlankDraft("draft-notices");
  draft.notices = [
    { ...blankNotice(), id: "n1" },
    { ...blankNotice(), id: "n2" },
  ];

  const summaries = noticeSummaries(draft);

  assert.equal(summaries.length, 2);
  assert.deepEqual(
    summaries.map((n) => n.key),
    ["n1", "n2"],
  );
  assert.deepEqual(
    summaries.map((n) => n.label),
    ["Demand notice 1", "Demand notice 2"],
  );
});

describe("complainantSummary — the addresses", () => {
  const home = {
    line1: "1 Hill Road",
    city: "Kollam",
    district: "Kollam",
    state: "Kerala",
    pin: "691001",
  };
  const native = {
    line1: "2 Lake Road",
    city: "Kochi",
    district: "Ernakulam",
    state: "Kerala",
    pin: "682001",
  };

  it("shows no permanent address when it is the same as the present one", () => {
    const c = { ...blankComplainant(), name: "Asha", res: home, permSame: "yes" as const };
    const summary = complainantSummary(c);
    assert.equal(summary.permanentSame, "Yes");
    assert.equal(summary.permanentAddress, "");
  });

  it("shows the permanent address only when the filer said it differs", () => {
    const c = {
      ...blankComplainant(),
      name: "Asha",
      res: home,
      permSame: "no" as const,
      perm: native,
    };
    const summary = complainantSummary(c);
    assert.equal(summary.permanentSame, "No");
    assert.match(summary.permanentAddress, /2 Lake Road/);
  });

  it("asks an institution nothing about a permanent address", () => {
    const c = {
      ...blankComplainant(),
      type: "institution" as const,
      entName: "Acme",
      entAddr: home,
    };
    const summary = complainantSummary(c);
    assert.equal(summary.permanentSame, "");
    assert.equal(summary.permanentAddress, "");
  });
});
