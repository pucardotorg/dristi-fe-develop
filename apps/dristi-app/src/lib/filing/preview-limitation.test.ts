import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { jurisdictionSummary } from "@/components/filing/sections/preview/derive";

import { createBlankDraft } from "./blank";
import type { FilingDraft } from "./types";

function filedOn(causeDate: string, filingDate: string): FilingDraft {
  const draft = createBlankDraft("d1", null, "pss25");
  draft.jurisdiction.causeDate = causeDate;
  draft.jurisdiction.filingDate = filingDate;
  return draft;
}

describe("jurisdictionSummary limitation (JUR-11)", () => {
  it("counts one calendar month, not 30 days, after a 31-day month", () => {
    const summary = jurisdictionSummary(filedOn("2025-12-31", "2026-01-31"));
    assert.equal(summary.inTime, true);
    assert.equal(summary.delayText, "previewDerive_noneWithinLimitation");
  });

  it("is late the day after the month runs out, by the days past it", () => {
    const summary = jurisdictionSummary(filedOn("2025-12-31", "2026-02-02"));
    assert.equal(summary.inTime, false);
    assert.equal(summary.delayText, "2 days beyond the one-month limit");
  });

  it("matches the form after a short month", () => {
    // 31 Jan + one month is the last day of February.
    assert.equal(jurisdictionSummary(filedOn("2026-01-31", "2026-02-28")).inTime, true);
    assert.equal(jurisdictionSummary(filedOn("2026-01-31", "2026-03-01")).inTime, false);
  });
});
