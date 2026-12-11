import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildDocumentGroups, createBlankDraft, partyUploadSlots } from "./blank";
import type { FilingDraft, StoredFileRef } from "./types";

const FILE: StoredFileRef = {
  id: "f1",
  name: "vakalat.pdf",
  size: 1200,
  type: "application/pdf",
  ext: "PDF",
};

function complainantDocs(draft: FilingDraft): string[] {
  const docs = buildDocumentGroups(draft).find((g) => g.id === "complainant-1")?.docs ?? [];
  return docs.map((d) => `${d.name}${d.required ? " *" : ""}`);
}

function vakalatSlot(draft: FilingDraft) {
  return draft.intake.parties[0].slots.find((s) => s.docType === "vakalatnama");
}

describe("Vakalatnama for a party-in-person (DCM-12)", () => {
  for (const caseType of ["s138", "pss25"] as const) {
    it(`asks a complainant with an advocate for one (${caseType})`, () => {
      const draft = createBlankDraft("d1", null, caseType);
      draft.complainants[0].pip = "no";
      assert.ok(complainantDocs(draft).includes("Vakalatnama *"));
      assert.ok(partyUploadSlots(draft, 0).some((s) => s.docType === "vakalatnama"));
    });

    it(`asks a party-in-person for none (${caseType})`, () => {
      const draft = createBlankDraft("d1", null, caseType);
      draft.complainants[0].pip = "yes";
      assert.ok(!complainantDocs(draft).some((n) => n.startsWith("Vakalatnama")));
      assert.ok(!partyUploadSlots(draft, 0).some((s) => s.docType === "vakalatnama"));
    });
  }

  it("keeps a file already uploaded in view, as optional", () => {
    const draft = createBlankDraft("d1", null, "pss25");
    draft.complainants[0].pip = "yes";
    const slot = vakalatSlot(draft);
    assert.ok(slot);
    slot.file = FILE;
    assert.ok(complainantDocs(draft).includes("Vakalatnama"));
    assert.ok(partyUploadSlots(draft, 0).some((s) => s.docType === "vakalatnama"));
  });

  it("shows the upload slot on a new draft, before the complainant step", () => {
    const draft = createBlankDraft("d1", null, "s138");
    assert.ok(partyUploadSlots(draft, 0).some((s) => s.docType === "vakalatnama"));
  });
});
