import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { storedFileNames } from "./form-codec";

describe("form codec: stored file names", () => {
  it("lists every attached file's name, nested or not, in form order", () => {
    const stored = {
      applicationDetails: { text: "x" },
      documents: [
        { __file: "witnesses.pdf" },
        { label: "Affidavit", file: { __file: "affidavit.pdf" } },
      ],
      when: { __date: "2026-08-10T00:00:00.000Z" },
    };
    assert.deepEqual(storedFileNames(stored), ["witnesses.pdf", "affidavit.pdf"]);
  });

  it("is empty for a form with no attachments", () => {
    assert.deepEqual(storedFileNames({}), []);
    assert.deepEqual(storedFileNames(null), []);
  });
});
