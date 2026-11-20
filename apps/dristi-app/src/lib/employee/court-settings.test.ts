import assert from "node:assert/strict";
import { test } from "node:test";

import {
  courtSettingsSectionFor,
  courtSettingsSections,
  seatSigns,
  seatWorksCauseList,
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

test("every seat keeps the other eight sections, in menu order", () => {
  assert.deepEqual(ids(courtSettingsSections("post-officer", "kerala")), [
    "profile",
    "courtrooms",
    "security",
    "preferences",
    "shortcuts",
    "workspace",
    "help",
    "legal",
  ]);
});

test("what a seat is offered follows its state's roles, not its title", () => {
  /* The Kerala typist drafts and fills orders; the Punjab & Haryana Typist / Steno only drafts. */
  assert.equal(seatWritesOrders("typist", "kerala"), true);
  assert.equal(seatWritesOrders("typist", "punjab-haryana"), true);
  assert.equal(seatWritesOrders("scrutiny-officer", "kerala"), false);
  assert.equal(seatWritesOrders("post-officer", "gujarat"), false);
  assert.equal(seatWorksCauseList("bench-clerk", "kerala"), true);
  assert.equal(seatWorksCauseList("scrutiny-officer", "kerala"), false);
  assert.equal(seatSigns("post-officer", "kerala"), false);
  /* A seat a state does not have holds nothing. */
  assert.equal(seatSigns("ahlmad", "kerala"), false);
});

test("an unknown or unavailable section falls back to the first", () => {
  const typist = courtSettingsSections("typist", "kerala");
  assert.equal(courtSettingsSectionFor("shortcuts", typist), "shortcuts");
  assert.equal(courtSettingsSectionFor("signature", typist), "profile");
  assert.equal(courtSettingsSectionFor(undefined, typist), "profile");
  assert.equal(courtSettingsSectionFor("nonsense", typist), "profile");
});
