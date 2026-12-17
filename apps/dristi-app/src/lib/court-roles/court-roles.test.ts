import assert from "node:assert/strict";
import { test } from "node:test";

import { allActions, deriveSeat, effectiveActions, holdsAny } from "./actions";
import { postingsOf } from "./postings";
import type { CourtEstablishment } from "./types";

function establishment(partial: Partial<CourtEstablishment>): CourtEstablishment {
  return {
    id: "est-1",
    name: "NI Act Court, Ernakulam",
    actions: [],
    courtrooms: [],
    ...partial,
  };
}

test("effectiveActions unions establishment and courtroom actions", () => {
  const est = establishment({
    actions: ["scrutiny.flag"],
    courtrooms: [
      { id: "cr-1", name: "Courtroom 1", roles: [], actions: ["orders.edit_text"] },
      { id: "cr-2", name: "Courtroom 2", roles: [], actions: ["scrutiny.flag"] },
    ],
  });
  assert.deepEqual([...effectiveActions(est)].sort(), ["orders.edit_text", "scrutiny.flag"]);
});

test("allActions unions codes across multiple establishments", () => {
  const codes = allActions([
    establishment({ actions: ["scrutiny.flag"] }),
    establishment({
      actions: ["registration.register"],
      courtrooms: [{ id: "cr-1", name: "Courtroom 1", roles: [], actions: ["orders.edit_text"] }],
    }),
  ]);
  assert.deepEqual([...codes].sort(), [
    "orders.edit_text",
    "registration.register",
    "scrutiny.flag",
  ]);
});

test("allActions returns an empty set for no establishments", () => {
  assert.equal(allActions([]).size, 0);
});

test("holdsAny is true only when a wanted code is present", () => {
  const codes = new Set(["registration.register"]);
  assert.equal(holdsAny(codes, ["scrutiny.flag", "registration.register"]), true);
  assert.equal(holdsAny(codes, ["scrutiny.flag"]), false);
});

test("deriveSeat gives the scrutiny seat to a scrutiny action, from either level", () => {
  assert.equal(deriveSeat([establishment({ actions: ["scrutiny.forward"] })]), "scrutiny-officer");
  assert.equal(
    deriveSeat([
      establishment({
        actions: [],
        courtrooms: [{ id: "cr-1", name: "Courtroom 1", roles: [], actions: ["scrutiny.flag"] }],
      }),
    ]),
    "scrutiny-officer",
  );
});

test("deriveSeat falls back to the bench without scrutiny actions", () => {
  assert.equal(deriveSeat([establishment({ actions: ["registration.register"] })]), "magistrate");
  assert.equal(deriveSeat([]), "magistrate");
});

test("postingsOf lists each courtroom when an establishment has them", () => {
  const postings = postingsOf([
    establishment({
      courtrooms: [
        { id: "cr-1", name: "Courtroom 1", roles: [], actions: [] },
        { id: "cr-2", name: "Courtroom 2", roles: [], actions: [] },
      ],
    }),
  ]);
  assert.deepEqual(
    postings.map((p) => p.id),
    ["cr-1", "cr-2"],
  );
  assert.equal(postings[0].court, "Courtroom 1");
  assert.equal(postings[0].district, "NI Act Court, Ernakulam");
});

test("postingsOf falls back to the establishment when it has no courtrooms", () => {
  const postings = postingsOf([establishment({ id: "est-9", name: "NI Act Court, Ernakulam" })]);
  assert.equal(postings.length, 1);
  assert.deepEqual(postings[0], {
    id: "est-9",
    label: "NI Act Court, Ernakulam",
    court: "NI Act Court, Ernakulam",
    district: "NI Act Court, Ernakulam",
  });
});
