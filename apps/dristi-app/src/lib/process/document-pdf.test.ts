import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { PDFDocument } from "pdf-lib";

import { buildProcessPdf } from "./document-pdf";
import { seedProcesses } from "./sandbox";

describe("buildProcessPdf", () => {
  it("writes every seeded process as a one-page PDF", async () => {
    for (const process of seedProcesses("2026-12-01")) {
      const blob = await buildProcessPdf(process);
      assert.equal(blob.type, "application/pdf");
      const pdf = await PDFDocument.load(await blob.arrayBuffer());
      assert.equal(pdf.getPageCount(), 1);
      assert.match(pdf.getTitle() ?? "", new RegExp(process.caseNumber.replace(/\//g, "\\/")));
    }
  });
});
