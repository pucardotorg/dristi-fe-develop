import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { CASES } from "./fixtures";
import { findCaseRecord, PARTY_CASES } from "./party-cases";
import pack from "./parties-dummy.json";
import { participantsFile } from "./parties";
import {
  addressLabels,
  addressLines,
  CONTACT_RULES,
  contactFor,
  litigantContactRole,
} from "./party-contacts";

const RECORDS = [...CASES, ...PARTY_CASES];
const recordById = (id: string) => {
  const record = findCaseRecord(id);
  assert.ok(record, `no fixture record ${id}`);
  return record;
};

describe("party contacts", () => {
  it("writes out every person in an authored case pack", () => {
    const register = new Set(Object.keys(pack.contactRegister));
    for (const caseId of Object.keys(pack.cases)) {
      const file = participantsFile(recordById(caseId));
      const people = [
        ...file.litigants.map((party) => party.name),
        ...file.litigants.flatMap((party) => party.powerOfAttorneyHolder ?? []),
        ...file.litigants.flatMap((party) =>
          party.entityRepresentative && !party.entityRepresentative.partyId
            ? [party.entityRepresentative.name]
            : [],
        ),
        ...file.witnesses.map((witness) => witness.name),
      ];
      for (const name of people) {
        assert.ok(register.has(name), `${caseId}: ${name} has no contactRegister row`);
      }
    }
  });

  it("gives every person on every case at least one address", () => {
    for (const record of RECORDS) {
      const file = participantsFile(record);
      for (const person of [...file.litigants, ...file.witnesses]) {
        assert.ok(person.contact.addresses.length > 0, `${record.id}: ${person.name}`);
      }
    }
  });

  it("makes up the same details for the same name every time", () => {
    assert.deepEqual(contactFor("Nobody In The Register", "individual"), {
      ...contactFor("Nobody In The Register", "individual"),
    });
    assert.equal(contactFor("Nobody Ltd", "entity").age, undefined);
  });

  it("shows age for an accused person but not for an institution or person in charge", () => {
    assert.equal(CONTACT_RULES["accused-individual"].age, true);
    assert.equal(CONTACT_RULES["accused-institution"].age, false);
    assert.equal(CONTACT_RULES["person-in-charge"].age, false);
    assert.equal(CONTACT_RULES["accused-individual"].policeStation, true);
    assert.equal(CONTACT_RULES["complainant-individual"].policeStation, false);
    assert.equal(CONTACT_RULES.witness.policeStation, false);
  });

  it("reads each litigant's role from side, kind and whom they answer for", () => {
    assert.equal(
      litigantContactRole({ side: "complainant", kind: "entity" }),
      "complainant-institution",
    );
    assert.equal(
      litigantContactRole({ side: "accused", kind: "individual", represents: {} }),
      "person-in-charge",
    );
    assert.equal(litigantContactRole({ side: "accused", kind: "entity" }), "accused-institution");
  });

  it("keeps the declared-unknown accused apart from a detail never given", () => {
    const deepa = participantsFile(recordById("c-1001")).litigants.find(
      (party) => party.name === "Deepa Pillai",
    );
    assert.equal(deepa?.contact.notKnown, true);
    assert.equal(deepa?.contact.phone, undefined);
  });

  it("names addresses the way e-filing asked for them", () => {
    const address = {
      line1: "1",
      city: "Kochi",
      pin: "682011",
      district: "Ernakulam",
      state: "Kerala",
    };
    assert.deepEqual(addressLabels("complainant-individual", [{ kind: "permanent", address }]), [
      { kind: "permanent-and-current" },
    ]);
    assert.deepEqual(
      addressLabels("poa-holder", [
        { kind: "permanent", address },
        { kind: "current", address },
      ]),
      [{ kind: "permanent" }, { kind: "current" }],
    );
    assert.deepEqual(addressLabels("accused-individual", [{ address }, { address }]), [
      { kind: "numbered", number: 1 },
      { kind: "numbered", number: 2 },
    ]);
    assert.deepEqual(addressLabels("witness", [{ address }]), [{ kind: "address" }]);
  });

  it("says a district named for its city once", () => {
    assert.deepEqual(
      addressLines({
        line1: "A",
        city: "Kollam",
        pin: "691001",
        district: "Kollam",
        state: "Kerala",
      }),
      ["A", "Kollam · Kerala 691001"],
    );
  });

  it("carries a complainant institution's representative's details, not an accused one's", () => {
    const chit = participantsFile(recordById("c-1010")).litigants[0];
    assert.equal(chit?.entityRepresentative?.contact?.phone, "98472 85130");
    const traders = participantsFile(recordById("c-1001")).litigants.find(
      (party) => party.name === "Anand Traders",
    );
    assert.equal(traders?.entityRepresentative?.contact, undefined);
  });
});
