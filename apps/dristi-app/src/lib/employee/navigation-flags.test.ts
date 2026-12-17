import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { FLAGS_OFF, resolveFlags } from "@/lib/flags/resolve";

import {
  COURT_NAV_GROUPS,
  COURT_NAV_LINKS,
  COURT_NAV_TRAILING,
  courtNavGroupsForFlags,
  courtNavItemsForFlags,
  navRowShownByFlags,
} from "./navigation";

const ALL_ON = resolveFlags({ FF_ALPHA_RELEASE: "true" });

const ids = (items: { id: string }[]) => items.map((item) => item.id);

describe("court rail rows behind feature flags", () => {
  it("keeps only the connected screens with every flag off", () => {
    assert.deepEqual(ids(courtNavItemsForFlags(COURT_NAV_LINKS, FLAGS_OFF)), []);
    assert.deepEqual(ids(courtNavItemsForFlags(COURT_NAV_TRAILING, FLAGS_OFF)), []);
    const groups = courtNavGroupsForFlags(COURT_NAV_GROUPS, FLAGS_OFF);
    assert.deepEqual(
      groups.flatMap((group) => ids(group.items)),
      ["scrutiny", "register-cases", "approve-registrations"],
    );
    assert.deepEqual(ids(groups), ["actions"], "groups left empty are dropped");
  });

  it("changes nothing with every flag on", () => {
    assert.deepEqual(courtNavItemsForFlags(COURT_NAV_LINKS, ALL_ON), COURT_NAV_LINKS);
    assert.deepEqual(courtNavItemsForFlags(COURT_NAV_TRAILING, ALL_ON), COURT_NAV_TRAILING);
    assert.deepEqual(courtNavGroupsForFlags(COURT_NAV_GROUPS, ALL_ON), COURT_NAV_GROUPS);
  });

  it("hides the combined rows and the split cognizance rows with their features", () => {
    assert.equal(navRowShownByFlags("todays-actions", FLAGS_OFF), false);
    assert.equal(navRowShownByFlags("cognizance-with-delay", FLAGS_OFF), false);
    assert.equal(navRowShownByFlags("todays-actions", ALL_ON), true);
  });

  it("hides All cases with its feature", () => {
    assert.equal(navRowShownByFlags("all-cases", FLAGS_OFF), false);
    assert.equal(navRowShownByFlags("all-cases", ALL_ON), true);
  });
});
