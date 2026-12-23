import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { COURT_PROFILES } from "@/lib/court/profiles";

import { CASES, FIXTURE_TODAY } from "./fixtures";
import {
  buildCasesHref,
  countAppliedFilters,
  countCasesByView,
  initialBookmarks,
  caseTypeOptions,
  parseCasesQuery,
  selectCases,
  stageGroupLabel,
  stageOptionsFor,
  statusOf,
} from "./query";
import { caseTypeOf } from "./case-type";
import { partiesLabel } from "./types";

const NOW = new Date(FIXTURE_TODAY).getTime();
const BOOKMARKS = new Set(initialBookmarks(CASES));

function everyCase(query: ReturnType<typeof parseCasesQuery>) {
  return selectCases({ query: { ...query, pageSize: "all" }, bookmarks: BOOKMARKS, now: NOW });
}

describe("Active and Disposed views (row 300)", () => {
  it("opens on Active: the plain /cases holds no disposed case", () => {
    const query = parseCasesQuery({});
    assert.equal(query.view, "active");
    assert.equal(buildCasesHref(query), "/cases");
    const shown = everyCase(query);
    assert.ok(shown.total > 0);
    assert.ok(CASES.some((record) => statusOf(record) === "disposed"));
    for (const id of shown.ids) {
      const record = CASES.find((entry) => entry.id === id);
      assert.notEqual(record && statusOf(record), "disposed");
    }
  });

  it("Disposed holds every disposed case and nothing else", () => {
    const query = parseCasesQuery({ view: "disposed" });
    const disposed = CASES.filter((record) => statusOf(record) === "disposed");
    assert.deepEqual(new Set(everyCase(query).ids), new Set(disposed.map((record) => record.id)));
    assert.equal(buildCasesHref(query), "/cases?view=disposed");
  });

  it("Active's status pick is live statuses only, both meaning none", () => {
    assert.deepEqual(parseCasesQuery({ status: "long-pending" }).status, ["long-pending"]);
    assert.deepEqual(parseCasesQuery({ status: ["ongoing", "long-pending"] }).status, []);
    const ongoing = everyCase(parseCasesQuery({ status: "ongoing" }));
    for (const id of ongoing.ids) {
      const record = CASES.find((entry) => entry.id === id);
      assert.equal(record && statusOf(record), "ongoing");
    }
  });

  it("older links keep working", () => {
    // Disposed as the only status was the old way to see disposed cases.
    const onlyDisposed = parseCasesQuery({ status: "disposed" });
    assert.equal(onlyDisposed.view, "disposed");
    assert.deepEqual(onlyDisposed.status, []);
    // Mixed with a live status, the live pick wins and Disposed is dropped.
    const mixed = parseCasesQuery({ status: ["ongoing", "disposed"] });
    assert.equal(mixed.view, "active");
    assert.deepEqual(mixed.status, ["ongoing"]);
    // The old catch-all folder lands on the Disposed list; an outcome folder stays open in it.
    const catchAll = parseCasesQuery({}, { bucket: "disposed" });
    assert.equal(catchAll.view, "disposed");
    assert.equal(catchAll.bucket, null);
    const outcome = parseCasesQuery({}, { bucket: "convicted" });
    assert.equal(outcome.view, "disposed");
    assert.equal(outcome.bucket, "convicted");
  });

  it("switching tab drops the other view's status and stage, keeps search and bookmarks", () => {
    const active = parseCasesQuery({
      status: "ongoing",
      stage: "evidence",
      q: "traders",
      bookmarked: "1",
    });
    const href = buildCasesHref(active, { view: "disposed", status: [], stage: [] });
    assert.equal(href, "/cases?view=disposed&bookmarked=1&q=traders");
    // A stage that belongs to Active is not carried into Disposed even if left in.
    assert.equal(
      buildCasesHref(active, { view: "disposed" }),
      "/cases?view=disposed&bookmarked=1&q=traders",
    );
  });

  it("the stage group reads by view", () => {
    assert.equal(stageGroupLabel(parseCasesQuery({})), "Stage");
    assert.equal(stageGroupLabel(parseCasesQuery({ view: "disposed" })), "Outcome");
    const outcomes = stageOptionsFor(parseCasesQuery({ view: "disposed" })).map((o) => o.value);
    assert.ok(outcomes.includes("convicted"));
    assert.ok(!stageOptionsFor(parseCasesQuery({})).some((o) => o.value === "disposed"));
  });

  it("the tab is not a filter: the Filters count ignores it", () => {
    assert.equal(countAppliedFilters(parseCasesQuery({ view: "disposed" })), 0);
    assert.equal(countAppliedFilters(parseCasesQuery({ status: "ongoing" })), 1);
  });

  it("tab counts follow search and bookmarks, not the other view's filters", () => {
    const all = countCasesByView({
      query: parseCasesQuery({ status: "ongoing" }),
      bookmarks: BOOKMARKS,
      now: NOW,
      source: CASES,
    });
    assert.equal(all.active, CASES.filter((record) => statusOf(record) !== "disposed").length);
    assert.equal(all.disposed, CASES.filter((record) => statusOf(record) === "disposed").length);

    // A party name shared by a live and a disposed case shows in both counts.
    const disposed = CASES.find((record) => statusOf(record) === "disposed");
    assert.ok(disposed);
    const name = partiesLabel(disposed);
    const searched = countCasesByView({
      query: parseCasesQuery({ q: name }),
      bookmarks: BOOKMARKS,
      now: NOW,
      source: CASES,
    });
    assert.ok(searched.disposed >= 1);

    const bookmarked = countCasesByView({
      query: parseCasesQuery({ bookmarked: "1" }),
      bookmarks: BOOKMARKS,
      now: NOW,
      source: CASES,
    });
    assert.equal(bookmarked.active + bookmarked.disposed, BOOKMARKS.size);
  });
});

describe("Case type filter and search (CSL-09, CSL-03)", () => {
  const { caseTypes } = COURT_PROFILES.gujarat;

  it("offers the types the court hears, and one locked type in Kerala", () => {
    assert.deepEqual(
      caseTypeOptions(caseTypes).map((option) => option.label),
      ["S-138, NI Act", "S-25, PSS Act"],
    );
    assert.equal(caseTypeOptions(COURT_PROFILES.kerala.caseTypes).length, 1);
  });

  it("keeps only the ticked type; both ticked means no filter", () => {
    const shown = everyCase(parseCasesQuery({ type: "pss25" }));
    assert.ok(shown.total > 0);
    for (const record of shown.rows) assert.equal(caseTypeOf(record), "pss25");
    assert.deepEqual(parseCasesQuery({ type: ["s138", "pss25"] }).type, []);
    assert.equal(countAppliedFilters(parseCasesQuery({ type: "pss25" })), 1);
  });

  it("finds PSS cases by name only where the court hears them", () => {
    const query = { ...parseCasesQuery({ q: "pss" }), pageSize: "all" as const };
    const find = (offered: typeof caseTypes) =>
      selectCases({ query, bookmarks: BOOKMARKS, now: NOW, caseTypes: offered }).total;
    assert.equal(find(caseTypes), everyCase(parseCasesQuery({ type: "pss25" })).total);
    assert.equal(find(COURT_PROFILES.kerala.caseTypes), 0);
  });
});
