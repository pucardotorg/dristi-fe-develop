import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createBlankDraft } from "./blank";
import { joinProgress, parseProgress, progressKey, splitProgress } from "./draft-progress";

function draftOnCheque() {
  const draft = createBlankDraft("d1");
  draft.lastStep = "cheque";
  draft.visited = ["upload", "complainant", "cheque"];
  draft.dismissed = { advocateInfo: true, accusedAddress: false };
  return draft;
}

describe("draft progress lives apart from the draft", () => {
  it("splits the progress off and joins it back unchanged", () => {
    const draft = draftOnCheque();
    const { stored, progress } = splitProgress(draft);
    assert.equal("lastStep" in stored, false);
    assert.equal("visited" in stored, false);
    assert.equal("dismissed" in stored, false);
    assert.deepEqual(joinProgress(stored, parseProgress(JSON.stringify(progress))), draft);
  });

  it("reads a draft saved before progress moved from its own fields", () => {
    const draft = draftOnCheque();
    assert.deepEqual(joinProgress(draft, null), draft);
  });

  it("prefers the saved progress over what an older record still carries", () => {
    const draft = draftOnCheque();
    const joined = joinProgress(draft, {
      lastStep: "accused",
      dismissed: { advocateInfo: false, accusedAddress: true },
    });
    assert.equal(joined.lastStep, "accused");
    assert.deepEqual(joined.dismissed, { advocateInfo: false, accusedAddress: true });
    assert.deepEqual(joined.visited, draft.visited);
  });

  it("opens a draft with no progress anywhere on the first step, nothing dismissed", () => {
    const { stored } = splitProgress(draftOnCheque());
    const joined = joinProgress(stored, null);
    assert.equal(joined.lastStep, "upload");
    assert.equal(joined.visited, undefined);
    assert.deepEqual(joined.dismissed, { advocateInfo: false, accusedAddress: false });
  });

  it("ignores progress it cannot read, and steps it does not know", () => {
    assert.equal(parseProgress(null), null);
    assert.equal(parseProgress("not json"), null);
    assert.equal(parseProgress(JSON.stringify({ lastStep: "nowhere" })), null);
    assert.deepEqual(
      parseProgress(JSON.stringify({ lastStep: "pay-fees", visited: ["cheque", "nowhere"] })),
      {
        lastStep: "pay-fees",
        visited: ["cheque"],
        dismissed: { advocateInfo: false, accusedAddress: false },
      },
    );
  });

  it("keeps one key per draft", () => {
    assert.notEqual(progressKey("a"), progressKey("b"));
  });
});
