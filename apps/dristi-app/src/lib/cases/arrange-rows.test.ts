import assert from "node:assert/strict";
import { test } from "node:test";

import { movedTo, offsetWhileDragging, placeUnder, settledOffset } from "./arrange-rows";

/* The first row wraps to two lines. */
const rows = [
  { top: 100, height: 70 },
  { top: 170, height: 50 },
  { top: 220, height: 50 },
];

test("an entry is taken to another place", () => {
  assert.deepEqual(movedTo(["a", "b", "c"], 0, 2), ["b", "c", "a"]);
  assert.deepEqual(movedTo(["a", "b", "c"], 2, 0), ["c", "a", "b"]);
});

test("a row takes a place once its leading edge is past the middle of the row there", () => {
  assert.equal(placeUnder(rows, 0, 20).to, 0);
  assert.equal(placeUnder(rows, 0, 30).to, 1);
  assert.equal(placeUnder(rows, 0, 80).to, 2);
  assert.equal(placeUnder(rows, 2, -20).to, 2);
  assert.equal(placeUnder(rows, 2, -30).to, 1);
  assert.equal(placeUnder(rows, 2, -90).to, 0);
});

test("a row never leaves the list", () => {
  assert.deepEqual(placeUnder(rows, 0, 900), { to: 2, by: 100 });
  assert.deepEqual(placeUnder(rows, 2, -900), { to: 0, by: -120 });
});

test("the rows passed make room, and the dragged one settles past them", () => {
  const down = { from: 0, to: 1, by: 40, rows };
  assert.deepEqual(
    [0, 1, 2].map((index) => offsetWhileDragging(down, index)),
    [40, -70, 0],
  );
  assert.equal(settledOffset(rows, 0, 1), 50);
  assert.equal(settledOffset(rows, 2, 0), -120);
  assert.equal(settledOffset(rows, 1, 1), 0);
});
