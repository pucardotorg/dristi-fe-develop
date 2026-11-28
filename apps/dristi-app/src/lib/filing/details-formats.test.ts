import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  DEFAULT_FORMATS,
  FILER_WRITES,
  defaultFormat,
  formatFieldNames,
  formatForFiler,
  formatPreview,
  formatProblems,
  mappedField,
  searchFormats,
  withFormat,
} from "./details-formats";

const format = (html: string, mappings: Record<string, string> = {}) => ({
  id: "f",
  name: "F",
  html,
  mappings,
});

describe("additional details formats", () => {
  it("writes a mapped variable into the filer's text as its field", () => {
    const f = format("<p>Drawn by [Drawer] on [Cheque Date].</p>", { Drawer: "Accused Name" });
    assert.equal(formatForFiler(f), "<p>Drawn by [Accused Name] on [Cheque Date].</p>");
  });

  it("matches a variable named after a field, and a mapping set by hand wins", () => {
    assert.equal(mappedField(format(""), "cheque date")?.name, "Cheque Date");
    const f = format("[Cheque Date]", { "Cheque Date": FILER_WRITES });
    assert.equal(mappedField(f, "Cheque Date"), undefined);
    assert.equal(formatForFiler(f), "[Cheque Date]");
  });

  it("leaves an unmapped variable as a blank for the filer", () => {
    assert.equal(formatForFiler(format("[How they met]")), "[How they met]");
  });

  it("starts with the standard §138 format", () => {
    assert.equal(DEFAULT_FORMATS.length, 1);
    assert.equal(formatForFiler(DEFAULT_FORMATS[0]), DEFAULT_FORMATS[0].html);
  });
});

describe("the default format", () => {
  it("is none until one is set", () => {
    assert.equal(defaultFormat(DEFAULT_FORMATS), undefined);
  });

  it("is the one marked", () => {
    const list = [
      { id: "a", name: "A", html: "", mappings: {} },
      { id: "b", name: "B", html: "", mappings: {}, isDefault: true },
    ];
    assert.equal(defaultFormat(list)?.id, "b");
  });
});

describe("the templates list", () => {
  const facts = {
    id: "a",
    name: "Facts",
    html: "<p>On [Cheque Date], [Drawer] issued [Cheque Number].</p><p>[Notes]</p>",
    mappings: { Drawer: "Accused Name", Notes: FILER_WRITES },
  };
  const notice = {
    id: "b",
    name: "Notice served",
    html: "<p>The notice was served.</p>",
    mappings: {},
    isDefault: true,
  };

  it("previews the words and lists the case details filled in, once each", () => {
    assert.equal(formatPreview(facts, 20), "On [Cheque Date], [D…");
    assert.equal(formatPreview(notice), "The notice was served.");
    assert.deepEqual(formatFieldNames(facts), ["Cheque Date", "Accused Name", "Cheque Number"]);
  });

  it("finds a template by its name or its words", () => {
    assert.deepEqual(
      searchFormats([facts, notice], "  NOTICE ").map((f) => f.id),
      ["b"],
    );
    assert.deepEqual(
      searchFormats([facts, notice], "issued").map((f) => f.id),
      ["a"],
    );
    assert.equal(searchFormats([facts, notice], "").length, 2);
  });

  it("needs a name and some text to save", () => {
    assert.deepEqual(formatProblems({ ...facts, name: " ", html: "<p><br></p>" }), [
      "nameMissing",
      "textMissing",
    ]);
    assert.deepEqual(formatProblems(facts), []);
  });

  it("saves in place or adds, and one default takes over from another", () => {
    const list = [facts, notice];
    assert.equal(withFormat(list, { ...facts, name: " Facts v2 " })[0].name, "Facts v2");
    const added = withFormat(list, {
      id: "c",
      name: "C",
      html: "<p>c</p>",
      mappings: {},
      isDefault: true,
    });
    assert.deepEqual(
      added.map((f) => [f.id, Boolean(f.isDefault)]),
      [
        ["a", false],
        ["b", false],
        ["c", true],
      ],
    );
    assert.equal(withFormat(list, { ...facts }).find((f) => f.id === "b")?.isDefault, true);
  });
});
