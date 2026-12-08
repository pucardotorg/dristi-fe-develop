import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createBlankDraft } from "./blank";
import { saveCorrectionField } from "./correction-save";
import type { CaseFilingRepository } from "./data/repository";
import { complainantBodies } from "./parties";
import type { FilingDraft } from "./types";

type Call = { op: "participant" | "evidence"; id: string; body: unknown };

function fakeApi() {
  const calls: Call[] = [];
  const api: Pick<CaseFilingRepository, "updateEvidence" | "updateParticipant"> = {
    async updateEvidence(_caseId, id, patch) {
      calls.push({ op: "evidence", id, body: patch });
      return { caseEvidenceId: id, evidenceType: "CHEQUE", ordinal: 1 };
    },
    async updateParticipant(_caseId, id, patch) {
      calls.push({ op: "participant", id, body: patch });
    },
  };
  return { api, calls };
}

const KOLLAM = {
  line1: "1 Hill Road",
  city: "Kollam",
  district: "Kollam",
  state: "Kerala",
  pin: "691001",
};

/** A draft whose one complainant is on the case, with what the case holds as its saved body. */
function savedDraft(): FilingDraft {
  const d = createBlankDraft("d-save");
  const c = d.complainants[0];
  c.name = "complainant sohan";
  c.age = "22";
  c.res = { ...KOLLAM };
  c.caseParticipantIds = ["p-1"];
  c.savedBodies = [JSON.stringify(complainantBodies(c)[0])];
  return d;
}

describe("saveCorrectionField — a complainant (LIT)", () => {
  it("writes the whole party once something about it changed", async () => {
    const d = savedDraft();
    d.complainants[0].age = "23";
    const { api, calls } = fakeApi();
    const saved: Array<[number, string]> = [];
    const sent = await saveCorrectionField(api, "case-1", "LIT-5[0]", d, (i, body) =>
      saved.push([i, body]),
    );
    assert.equal(sent, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.op, "participant");
    assert.equal(calls[0]?.id, "p-1");
    // The party goes whole: the age that changed and the address that did not.
    assert.equal(JSON.parse(JSON.stringify(calls[0]?.body)).age_at_filing, 23);
    assert.equal(JSON.parse(JSON.stringify(calls[0]?.body)).addresses[0].line1, KOLLAM.line1);
    // …and the caller is told what the case now holds, to record on the draft.
    assert.deepEqual(saved, [[0, JSON.stringify(complainantBodies(d.complainants[0])[0])]]);
  });

  it("writes a corrected address", async () => {
    const d = savedDraft();
    d.complainants[0].res = { ...KOLLAM, city: "Kochi", pin: "682001" };
    const { api, calls } = fakeApi();
    assert.equal(await saveCorrectionField(api, "case-1", "LIT-9[0]", d), true);
    assert.equal(JSON.parse(JSON.stringify(calls[0]?.body)).addresses[0].city, "Kochi");
  });

  it("sends nothing when the party is as the case already holds it", async () => {
    // A write answers every open flag on the party as corrected, so an unchanged one is not sent.
    const { api, calls } = fakeApi();
    assert.equal(await saveCorrectionField(api, "case-1", "LIT-5[0]", savedDraft()), false);
    assert.equal(calls.length, 0);
  });

  it("waits while the address is missing a part, rather than send one the backend refuses", async () => {
    const d = savedDraft();
    d.complainants[0].age = "23";
    d.complainants[0].res = { ...KOLLAM, city: "" };
    const { api, calls } = fakeApi();
    assert.equal(await saveCorrectionField(api, "case-1", "LIT-5[0]", d), false);
    assert.equal(calls.length, 0);
  });

  it("does nothing for a complainant that is not on the case", async () => {
    const d = savedDraft();
    d.complainants[0].caseParticipantIds = [];
    d.complainants[0].age = "23";
    const { api, calls } = fakeApi();
    assert.equal(await saveCorrectionField(api, "case-1", "LIT-5[0]", d), false);
    assert.equal(calls.length, 0);
  });
});

describe("saveCorrectionField — the other parts of the case", () => {
  it("writes a cheque's leaf through its evidence row", async () => {
    const d = createBlankDraft("d-chq");
    d.cheques[0].chequeEvidenceId = "ev-1";
    d.cheques[0].dateOnCheque = "2026-05-01";
    const { api, calls } = fakeApi();
    assert.equal(await saveCorrectionField(api, "case-1", "CHQ-1[0]", d), true);
    assert.deepEqual([calls[0]?.op, calls[0]?.id], ["evidence", "ev-1"]);
  });

  it("has no write for the derived dates (JUR) or an unknown ref", async () => {
    const { api, calls } = fakeApi();
    const d = savedDraft();
    assert.equal(await saveCorrectionField(api, "case-1", "JUR-9", d), false);
    assert.equal(await saveCorrectionField(api, "case-1", "junk", d), false);
    assert.equal(calls.length, 0);
  });
});
