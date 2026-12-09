import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  canHaveVariables,
  fitsCaseType,
  searchTemplates,
  sortTemplates,
  templateNameTaken,
  templatesForCaseTypes,
  templatesIn,
  templatesInPlaces,
  placesShown,
  templatePreview,
  templateText,
} from "./templates";
import type { Template } from "./types";

const make = (
  id: string,
  place: Template["place"],
  name: string,
  caseType: Template["caseType"] = "all",
): Template => ({
  id,
  place,
  name,
  html: `<p>${name} text</p>`,
  text: `${name} text`,
  caseType,
});

const LIST: Template[] = [
  make("a", "order", "Adjournment with costs"),
  make("b", "order", "Cognizance", "s138"),
  make("c", "statement", "Cross: notice"),
  make("d", "additional-details", "Short facts", "s138"),
];

describe("templates", () => {
  it("keeps each place's templates apart, in the order they were added", () => {
    assert.deepEqual(
      templatesIn(LIST, "order").map((t) => t.id),
      ["a", "b"],
    );
    assert.deepEqual(
      templatesIn(LIST, "additional-details").map((t) => t.id),
      ["d"],
    );
  });

  it("filters by Used in: the places picked, in list order; none picked shows all", () => {
    const all = ["order", "statement"] as const;
    assert.deepEqual(placesShown(all, []), ["order", "statement"]);
    assert.deepEqual(placesShown(all, ["statement"]), ["statement"]);
    assert.deepEqual(placesShown(all, ["statement", "order"]), ["order", "statement"]);
  });

  it("lists several places as one list, place by place in the order asked", () => {
    assert.deepEqual(
      templatesInPlaces(LIST, ["statement", "order"]).map((t) => t.id),
      ["c", "a", "b"],
    );
    assert.deepEqual(
      templatesInPlaces(LIST, ["additional-details"]).map((t) => t.id),
      ["d"],
    );
  });

  it("offers a template only in a case of its type, or every case (TMP-12)", () => {
    assert.equal(fitsCaseType(LIST[0], "pss25"), true);
    assert.equal(fitsCaseType(LIST[1], "s138"), true);
    assert.equal(fitsCaseType(LIST[1], "pss25"), false);
  });

  it("allows variables only for one case type (TMP-11)", () => {
    assert.equal(canHaveVariables("all"), false);
    assert.equal(canHaveVariables("s138"), true);
  });

  it("checks names within a place, ignoring case and spaces, and not against itself", () => {
    assert.equal(templateNameTaken(LIST, "order", "  adjournment WITH costs "), true);
    assert.equal(templateNameTaken(LIST, "order", "Adjournment with costs", "a"), false);
    assert.equal(templateNameTaken(LIST, "statement", "Adjournment with costs"), false);
  });

  it("filters by Applies to as shown; nothing picked keeps every template", () => {
    const list = [make("a", "order", "A", "all"), make("b", "order", "B", "s138")];
    assert.deepEqual(
      templatesForCaseTypes(list, []).map((t) => t.id),
      ["a", "b"],
    );
    assert.deepEqual(
      templatesForCaseTypes(list, ["s138"]).map((t) => t.id),
      ["b"],
    );
    assert.deepEqual(
      templatesForCaseTypes(list, ["all"]).map((t) => t.id),
      ["a"],
    );
  });

  it("sorts newest first, keeping undated templates in their order after the dated ones", () => {
    const list = [
      make("starter", "order", "Starter"),
      { ...make("old", "order", "Old"), createdAt: "2026-12-01T10:00:00.000Z" },
      make("legacy", "order", "Legacy"),
      { ...make("new", "order", "New"), createdAt: "2026-12-09T10:00:00.000Z" },
    ];
    assert.deepEqual(
      sortTemplates(list, "newest").map((t) => t.id),
      ["new", "old", "starter", "legacy"],
    );
  });

  it("sorts by name, ignoring case", () => {
    const list = [
      make("b", "order", "beta"),
      make("a", "order", "Alpha"),
      make("c", "order", "Gamma"),
    ];
    assert.deepEqual(
      sortTemplates(list, "name").map((t) => t.id),
      ["a", "b", "c"],
    );
  });

  it("searches names and words", () => {
    assert.deepEqual(
      searchTemplates(LIST, "cogn").map((t) => t.id),
      ["b"],
    );
    assert.deepEqual(
      searchTemplates(LIST, "notice text").map((t) => t.id),
      ["c"],
    );
    assert.equal(searchTemplates(LIST, "  ").length, LIST.length);
  });

  it("reads plain words out of formatted text", () => {
    assert.equal(templateText("<p>One</p><p><strong>Two</strong></p>"), "One Two");
  });

  it("previews a template without its heading, variables read as words", () => {
    assert.equal(
      templatePreview(
        "<p><strong>Facts of the case</strong></p><ol><li>The Complainant, [Complainant Name], files…</li></ol>",
      ),
      "The Complainant, Complainant Name, files…",
    );
    assert.equal(templatePreview("<p>The case is dismissed.</p>"), "The case is dismissed.");
  });
});
