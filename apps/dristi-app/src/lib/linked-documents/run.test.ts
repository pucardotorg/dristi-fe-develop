import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  KIND_GAP,
  MIN_SEGMENT,
  ZOOM_FIT,
  ZOOM_MAX,
  ZOOM_MIN,
  allocate,
  clampZoom,
  currentAt,
  filterGroups,
  groupsOf,
  layoutSegments,
  needsFind,
  segmentAt,
  stepFrom,
  settleZoom,
  stepZoom,
  wheelZoomFactor,
  trackPointAt,
  type RunEntry,
} from "./run";

const run: RunEntry[] = [
  { id: "main", name: "Application for adding witnesses" },
  { id: "a1", name: "List of witnesses", group: "Documents attached" },
  { id: "a2", name: "Affidavit in support", group: "Documents attached" },
  { id: "obj", name: "Objection", group: "Objection" },
  { id: "o1", name: "Order of the day, 5 November 2026", group: "Orders" },
  { id: "o2", name: "Order of the day, 12 November 2026", group: "Orders" },
];

describe("linked documents: contents", () => {
  it("groups linked documents by kind in run order, never the main", () => {
    const groups = groupsOf(run);
    assert.deepEqual(
      groups.map((group) => [group.name, group.items.map((item) => item.id)]),
      [
        ["Documents attached", ["a1", "a2"]],
        ["Objection", ["obj"]],
        ["Orders", ["o1", "o2"]],
      ],
    );
  });

  it("shows Find only past twelve linked documents", () => {
    assert.equal(needsFind(run), false);
    const long = [
      run[0],
      ...Array.from({ length: 13 }, (_, i) => ({ id: `o${i}`, name: "Order" })),
    ];
    assert.equal(needsFind(long), true);
  });

  it("filters by name or number and drops empty kinds", () => {
    const groups = filterGroups(groupsOf(run), "november");
    assert.deepEqual(
      groups.map((group) => group.name),
      ["Orders"],
    );
    const byNumber = filterGroups(
      groupsOf([run[0], { id: "x", number: "5.3.6", name: "Order", group: "Orders" }]),
      "5.3.6",
    );
    assert.equal(byNumber[0].items[0].id, "x");
  });
});

describe("linked documents: stepping", () => {
  it("moves one, ten, or to either end, and stops at the ends", () => {
    assert.equal(stepFrom(run, "main", "next"), "a1");
    assert.equal(stepFrom(run, "main", "previous"), "main");
    assert.equal(stepFrom(run, "a2", "last"), "o2");
    assert.equal(stepFrom(run, "o2", "next"), "o2");
    assert.equal(stepFrom(run, "o2", "first"), "main");
    assert.equal(stepFrom(run, "a1", "pageDown"), "o2");
    assert.equal(stepFrom(run, "obj", "pageUp"), "main");
  });
});

describe("linked documents: position map", () => {
  it("shares height in proportion, never under the floor", () => {
    const heights = allocate([100, 1, 1, 98], 200, MIN_SEGMENT);
    assert.equal(heights[1], MIN_SEGMENT);
    assert.equal(heights[2], MIN_SEGMENT);
    assert.ok(Math.abs(heights.reduce((a, b) => a + b, 0) - 200) < 0.001);
    assert.ok(heights[0] > heights[3]);
  });

  it("fits the track, with wider gaps where the kind changes", () => {
    const segments = layoutSegments(run, [2, 1, 2, 1, 1, 1], 400);
    const last = segments[segments.length - 1];
    assert.ok(last.top + last.height <= 401);
    // main → attached is a kind change
    assert.equal(segments[1].top - (segments[0].top + segments[0].height), KIND_GAP);
    // attached → attached is not
    assert.ok(segments[2].top - (segments[1].top + segments[1].height) <= 3);
    segments.forEach((segment) => assert.ok(segment.height >= MIN_SEGMENT));
  });

  it("keeps every segment visible with a long run on a short track", () => {
    const long: RunEntry[] = [
      run[0],
      ...Array.from({ length: 40 }, (_, i) => ({ id: `o${i}`, name: "Order", group: "Orders" })),
    ];
    const segments = layoutSegments(long, [2, ...Array(40).fill(1)], 120);
    segments.forEach((segment) => assert.ok(segment.height >= MIN_SEGMENT));
  });

  it("finds the nearest segment to a point", () => {
    const segments = [
      { id: "a", top: 0, height: 10 },
      { id: "b", top: 20, height: 10 },
    ];
    assert.equal(segmentAt(segments, 5)?.id, "a");
    assert.equal(segmentAt(segments, 16)?.id, "b");
    assert.equal(segmentAt(segments, 99)?.id, "b");
  });
});

describe("linked documents: scroll position", () => {
  const sections = [
    { id: "main", top: 0, height: 1000 },
    { id: "a1", top: 1000, height: 500 },
  ];

  it("names the document at the top edge of the well", () => {
    assert.equal(currentAt(sections, 0), "main");
    assert.equal(currentAt(sections, 999), "a1");
    assert.equal(currentAt(sections, 1200), "a1");
    assert.equal(currentAt([], 0), null);
  });

  it("maps a scroll position into that document's segment", () => {
    const segments = [
      { id: "main", top: 0, height: 100 },
      { id: "a1", top: 106, height: 50 },
    ];
    assert.equal(trackPointAt(sections, segments, 500), 50);
    assert.equal(trackPointAt(sections, segments, 1250), 131);
  });
});

describe("linked documents: zoom", () => {
  it("steps on the ladder, snapping a pinched value, within the limits", () => {
    assert.equal(stepZoom(1, 1), 1.25);
    assert.equal(stepZoom(1, -1), 0.75);
    assert.equal(stepZoom(1.1, 1), 1.25);
    assert.equal(stepZoom(1.1, -1), 1);
    assert.equal(stepZoom(ZOOM_MAX, 1), ZOOM_MAX);
    assert.equal(stepZoom(ZOOM_MIN, -1), ZOOM_MIN);
    assert.equal(clampZoom(9), ZOOM_MAX);
  });
});

describe("linked documents: pinch and wheel zoom", () => {
  it("catches Fit only on the way back to it", () => {
    assert.equal(settleZoom(1.2, 1.02), ZOOM_FIT);
    assert.equal(settleZoom(0.8, 0.98), ZOOM_FIT);
    /* A slow pinch out from Fit moves, not held. */
    assert.equal(settleZoom(1, 1.02), 1.02);
    assert.equal(settleZoom(1, 0.98), 0.98);
  });
  it("stays in range", () => {
    assert.equal(settleZoom(2, 9), ZOOM_MAX);
    assert.equal(settleZoom(0.6, 0.1), ZOOM_MIN);
  });
  it("caps one wheel notch to a step", () => {
    assert.equal(wheelZoomFactor(-1000), 1.25);
    assert.equal(wheelZoomFactor(1000), 0.8);
    assert.ok(wheelZoomFactor(-4) > 1 && wheelZoomFactor(-4) < 1.05);
  });
});
