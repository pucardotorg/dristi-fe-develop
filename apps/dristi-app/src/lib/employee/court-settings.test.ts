import assert from "node:assert/strict";
import { test } from "node:test";

import {
  COURT_SETTINGS_LINKS,
  rolesByArea,
  courtSettingsSectionFor,
  courtSettingsSections,
  seatSigns,
  seatWritesOrders,
} from "./court-settings";

const ids = (sections: ReturnType<typeof courtSettingsSections>) => sections.map((s) => s.id);

test("seats that sign get Digital signature; the rest do not", () => {
  assert.ok(ids(courtSettingsSections("magistrate", "kerala")).includes("signature"));
  assert.ok(ids(courtSettingsSections("bench-clerk", "kerala")).includes("signature"));
  for (const seat of ["typist", "scrutiny-officer", "post-officer"] as const) {
    assert.ok(!ids(courtSettingsSections(seat, "kerala")).includes("signature"), seat);
  }
});

test("only seats that write orders and statements get Templates", () => {
  assert.ok(ids(courtSettingsSections("typist", "kerala")).includes("templates"));
  assert.ok(ids(courtSettingsSections("bench-clerk", "kerala")).includes("templates"));
  for (const seat of ["scrutiny-officer", "post-officer"] as const) {
    assert.ok(!ids(courtSettingsSections(seat, "kerala")).includes("templates"), seat);
  }
});

test("every seat keeps the other seven sections, in menu order", () => {
  assert.deepEqual(ids(courtSettingsSections("post-officer", "kerala")), [
    "profile",
    "courtrooms",
    "security",
    "preferences",
    "shortcuts",
    "integrations",
    "report",
  ]);
});

test("Terms and Privacy leave Settings from the menu; neither opens as a section", () => {
  assert.deepEqual(
    COURT_SETTINGS_LINKS.map((link) => [link.id, link.group, link.href]),
    [
      ["support", "help", "/support"],
      ["terms", "help", "/terms"],
      ["privacy", "help", "/privacy"],
    ],
  );
  /* The old Legal section's link and the new items' ids both land on the first section. */
  const benchClerk = courtSettingsSections("bench-clerk", "kerala");
  for (const requested of ["legal", "help", "support", "terms", "privacy"]) {
    assert.equal(courtSettingsSectionFor(requested, benchClerk), "profile", requested);
  }
});

test("what a seat is offered follows its state's roles, not its title", () => {
  /* The Kerala typist drafts and fills orders; the Punjab & Haryana Typist / Steno only drafts. */
  assert.equal(seatWritesOrders("typist", "kerala"), true);
  assert.equal(seatWritesOrders("typist", "punjab-haryana"), true);
  assert.equal(seatWritesOrders("scrutiny-officer", "kerala"), false);
  assert.equal(seatWritesOrders("post-officer", "gujarat"), false);
  /* Workspace is gone; a link to it lands on Profile. */
  assert.equal(
    courtSettingsSectionFor("workspace", courtSettingsSections("bench-clerk", "kerala")),
    "profile",
  );
  assert.equal(seatSigns("post-officer", "kerala"), false);
  /* A seat a state does not have holds nothing. */
  assert.equal(seatSigns("ahlmad", "kerala"), false);
});

test("an unknown or unavailable section falls back to the first", () => {
  const typist = courtSettingsSections("typist", "kerala");
  assert.equal(courtSettingsSectionFor("shortcuts", typist), "shortcuts");
  assert.equal(courtSettingsSectionFor("templates", typist), "templates");
  assert.equal(courtSettingsSectionFor("signature", typist), "profile");
  assert.equal(courtSettingsSectionFor(undefined, typist), "profile");
  assert.equal(courtSettingsSectionFor("nonsense", typist), "profile");
});

test("a login's roles read in areas of work, in the order work moves", () => {
  assert.deepEqual(
    rolesByArea(["order-signer", "case-registerer", "a-diary-editor", "order-drafter"]),
    [
      { area: "cases", roles: ["case-registerer"] },
      { area: "orders", roles: ["order-signer", "order-drafter"] },
      { area: "a-diary", roles: ["a-diary-editor"] },
    ],
  );
  assert.deepEqual(rolesByArea([]), []);
});

test("the viewer roles and Bulk rescheduler (court-roles v10.18–v10.19) have a group", () => {
  assert.deepEqual(
    rolesByArea([
      "dashboard-viewer",
      "case-viewer",
      "bulk-rescheduler",
      "document-submitter",
      "register-viewer",
    ]),
    [
      { area: "cases", roles: ["case-viewer", "document-submitter"] },
      { area: "hearings", roles: ["bulk-rescheduler"] },
      { area: "dashboard", roles: ["dashboard-viewer", "register-viewer"] },
    ],
  );
});
