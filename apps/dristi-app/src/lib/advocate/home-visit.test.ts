import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  forgetHomeVisit,
  homeMomentDue,
  lastHomeDashboard,
  markHomeMoment,
  rememberHomeDashboard,
} from "./home-visit";
import { homeDay } from "./home-demo";
import type { HomeDashboard } from "./use-home-dashboard";

const home: HomeDashboard = {
  day: homeDay(),
  hearings: { courts: [], nextCourts: [] },
  joined: {},
  cases: [],
};

describe("home visit memory", () => {
  beforeEach(forgetHomeVisit);

  it("plays each moment once a day", () => {
    assert.equal(homeMomentDue("entrance", "2026-12-16"), true);
    markHomeMoment("entrance", "2026-12-16");
    assert.equal(homeMomentDue("entrance", "2026-12-16"), false);
    assert.equal(homeMomentDue("quickIntro", "2026-12-16"), true);
    assert.equal(homeMomentDue("entrance", "2026-12-17"), true);
  });

  it("gives back the last Home only for the same day", () => {
    assert.equal(lastHomeDashboard("2026-12-16"), null);
    rememberHomeDashboard("2026-12-16", home);
    assert.equal(lastHomeDashboard("2026-12-16"), home);
    assert.equal(lastHomeDashboard("2026-12-17"), null);
  });

  it("forgets everything on sign-out", () => {
    markHomeMoment("entrance", "2026-12-16");
    rememberHomeDashboard("2026-12-16", home);
    forgetHomeVisit();
    assert.equal(homeMomentDue("entrance", "2026-12-16"), true);
    assert.equal(lastHomeDashboard("2026-12-16"), null);
  });
});
