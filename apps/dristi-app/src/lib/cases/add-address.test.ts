import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { canAddAddress, type AddressSubject, type AddressViewer } from "./add-address";

const court: AddressViewer = { court: true, side: null, advocateLevel: false };
const complainantAdvocate: AddressViewer = {
  court: false,
  side: "complainant",
  advocateLevel: true,
};
const complainantOffice: AddressViewer = {
  court: false,
  side: "complainant",
  advocateLevel: false,
};
const accusedAdvocate: AddressViewer = { court: false, side: "accused", advocateLevel: true };

const accusedNotJoined: AddressSubject = {
  kind: "litigant",
  side: "accused",
  advocates: [],
  partyInPerson: false,
};
const accusedWithAdvocate: AddressSubject = { ...accusedNotJoined, advocates: ["Asha Nair"] };
const accusedInPerson: AddressSubject = { ...accusedNotJoined, partyInPerson: true };
const complainant: AddressSubject = { ...accusedNotJoined, side: "complainant" };
const witness: AddressSubject = { kind: "witness" };

describe("canAddAddress", () => {
  it("lets court staff add for an accused who has not joined and for a witness", () => {
    assert.equal(canAddAddress(court, accusedNotJoined), true);
    assert.equal(canAddAddress(court, witness), true);
  });

  it("lets the complainant's advocate add for the same people", () => {
    assert.equal(canAddAddress(complainantAdvocate, accusedNotJoined), true);
    assert.equal(canAddAddress(complainantAdvocate, witness), true);
  });

  it("stops once the accused has joined, through an advocate or in person", () => {
    assert.equal(canAddAddress(court, accusedWithAdvocate), false);
    assert.equal(canAddAddress(complainantAdvocate, accusedInPerson), false);
  });

  it("never offers it on the complainant", () => {
    assert.equal(canAddAddress(court, complainant), false);
    assert.equal(canAddAddress(accusedAdvocate, complainant), false);
  });

  it("keeps it from the accused side and from office access", () => {
    assert.equal(canAddAddress(accusedAdvocate, witness), false);
    assert.equal(canAddAddress(complainantOffice, accusedNotJoined), false);
    assert.equal(canAddAddress(complainantOffice, witness), false);
  });
});
