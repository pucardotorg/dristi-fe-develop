import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { COURT_PROFILES, registrationTypesFor } from "./profiles";

/* `SCR-13`: each state's registration types, as the scrutiny-registration handover lists them. */
describe("registration types", () => {
  it("gives Kerala and a Punjab & Haryana cheque case one type, so nothing is asked", () => {
    assert.deepEqual(
      COURT_PROFILES.kerala.registrationTypes.map((t) => t.name),
      ["Criminal complaint"],
    );
    assert.deepEqual(
      registrationTypesFor(COURT_PROFILES["punjab-haryana"], "s138").map((t) => t.code),
      ["NACT"],
    );
  });

  it("registers a PSS case as COMA in Punjab & Haryana, and as any of Gujarat's three", () => {
    assert.deepEqual(
      registrationTypesFor(COURT_PROFILES["punjab-haryana"], "pss25").map((t) => t.code),
      ["COMA"],
    );
    assert.equal(registrationTypesFor(COURT_PROFILES.gujarat, "pss25").length, 3);
  });

  it("gives Gujarat its three, each with its own number series", () => {
    assert.deepEqual(
      COURT_PROFILES.gujarat.registrationTypes.map((t) => t.code),
      ["eCC", "eCR EN", "eCRMA J"],
    );
  });
});

describe("case file download (CFL-15)", () => {
  it("lets a court leave out the one-PDF download", () => {
    assert.equal(COURT_PROFILES.kerala.caseFileSinglePdf, true);
    assert.equal(COURT_PROFILES["punjab-haryana"].caseFileSinglePdf, false);
  });
});
