import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { htmlToText } from "./plain";

describe("htmlToText", () => {
  it("drops tags and keeps the words", () => {
    assert.equal(htmlToText("<p>Hello world</p>"), "Hello world");
  });

  it("turns paragraph boundaries into line breaks", () => {
    assert.equal(
      htmlToText("<p>Take cognizance;</p><p>(b) Issue process</p>"),
      "Take cognizance;\n(b) Issue process",
    );
  });

  it("turns <br> into a line break", () => {
    assert.equal(htmlToText("Line one<br/>Line two"), "Line one\nLine two");
  });

  it("decodes the common entities", () => {
    assert.equal(htmlToText("<p>interest &amp; costs &lt; 6%</p>"), "interest & costs < 6%");
  });

  it("strips nested and attributed tags", () => {
    assert.equal(htmlToText('<p class="x">A <strong>bold</strong> claim</p>'), "A bold claim");
  });

  it("returns an empty string for empty input", () => {
    assert.equal(htmlToText(""), "");
  });

  it("leaves plain text unchanged", () => {
    assert.equal(htmlToText("Just text"), "Just text");
  });
});
