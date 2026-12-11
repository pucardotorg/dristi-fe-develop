import assert from "node:assert/strict";
import { test } from "node:test";

import { Scale } from "lucide-react";

import { REGISTRATION_ACTIONS, SCRUTINY_ACTIONS } from "@/lib/court-roles/actions";

import { courtNavGroupsForActions, navRowAllowedByActions, type CourtNavGroup } from "./navigation";

const SCRUTINY_ONLY = [...SCRUTINY_ACTIONS];
const REGISTRATION_ONLY = [...REGISTRATION_ACTIONS];

test("no actions known: every row is allowed, seat rules stand", () => {
  for (const id of ["scrutiny", "register-cases", "approve-registrations", "hearings"]) {
    assert.equal(navRowAllowedByActions(id, []), true);
  }
});

test("a scrutiny officer sees Scrutinise but not Register cases or Approve registrations", () => {
  assert.equal(navRowAllowedByActions("scrutiny", SCRUTINY_ONLY), true);
  assert.equal(navRowAllowedByActions("register-cases", SCRUTINY_ONLY), false);
  assert.equal(navRowAllowedByActions("approve-registrations", SCRUTINY_ONLY), false);
});

test("registration actions open Register cases but not Scrutinise", () => {
  assert.equal(navRowAllowedByActions("register-cases", REGISTRATION_ONLY), true);
  assert.equal(navRowAllowedByActions("scrutiny", REGISTRATION_ONLY), false);
});

test("approve-registrations is hidden without requests.approve_registration action", () => {
  assert.equal(
    navRowAllowedByActions("approve-registrations", [...SCRUTINY_ACTIONS, ...REGISTRATION_ACTIONS]),
    false,
  );
});

test("approve-registrations is visible with requests.approve_registration action", () => {
  assert.equal(
    navRowAllowedByActions("approve-registrations", ["requests.approve_registration"]),
    true,
  );
});

test("an ungated row is always allowed, whatever the actions", () => {
  assert.equal(navRowAllowedByActions("hearings", SCRUTINY_ONLY), true);
  assert.equal(navRowAllowedByActions("dashboard", REGISTRATION_ONLY), true);
});

test("courtNavGroupsForActions drops disallowed rows and then empty groups", () => {
  const groups: CourtNavGroup[] = [
    {
      id: "work",
      label: "Work",
      icon: Scale,
      items: [
        { id: "scrutiny", label: "Scrutinise" },
        { id: "hearings", label: "Hearings" },
      ],
    },
    {
      id: "registration",
      label: "Registration",
      icon: Scale,
      items: [{ id: "register-cases", label: "Register cases" }],
    },
  ];

  const result = courtNavGroupsForActions(groups, SCRUTINY_ONLY);

  // The scrutiny officer keeps Scrutinise + Hearings; the Registration group empties out.
  assert.deepEqual(
    result.map((group) => group.id),
    ["work"],
  );
  assert.deepEqual(
    result[0].items.map((item) => item.id),
    ["scrutiny", "hearings"],
  );
});
