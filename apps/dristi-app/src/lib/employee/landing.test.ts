import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { CourtId } from "@/lib/court/profiles";
import { REGISTRATION_ACTIONS, SCRUTINY_ACTIONS } from "@/lib/court-roles/actions";
import { FLAGS_OFF, resolveFlags } from "@/lib/flags/resolve";

import type { CourtRole } from "./content";
import { courtRowsOffered, landingAfterSignIn, type LandingContext } from "./landing";

const ALL_ON = resolveFlags({ FF_ALPHA_RELEASE: "true" });
/** Hearings switched off, All cases kept. */
const NO_HEARINGS = { ...ALL_ON, FF_COURT_HEARINGS: false };

const at = (
  role: CourtRole,
  court: CourtId,
  flags: LandingContext["flags"],
  actions: readonly string[] = [],
) => landingAfterSignIn({ role, court, actions, flags });

describe("landingAfterSignIn", () => {
  it("lands on Today's hearings while hearings are on", () => {
    assert.equal(at("magistrate", "kerala", ALL_ON), "/employee/hearings");
    assert.equal(at("post-officer", "kerala", ALL_ON), "/employee/sign-process");
  });

  it("lands the scrutiny officer on their queue: their rail has no hearings", () => {
    assert.equal(at("scrutiny-officer", "kerala", ALL_ON), "/employee/scrutiny");
  });

  it("with hearings off, lands the bench on All cases", () => {
    assert.equal(at("magistrate", "kerala", NO_HEARINGS), "/employee/cases");
    assert.equal(at("scrutiny-officer", "kerala", NO_HEARINGS), "/employee/scrutiny");
  });

  it("with hearings and All cases off, lands on a queue the rail still offers", () => {
    assert.equal(at("magistrate", "kerala", FLAGS_OFF), "/employee/register-cases");
  });

  it("never lands a Punjab & Haryana magistrate on Register cases, which that state has not", () => {
    // The scrutiny officer registers there (`SCR-11`), so the queue does not exist.
    const landing = at("magistrate", "punjab-haryana", FLAGS_OFF);
    assert.notEqual(landing, "/employee/register-cases");
    assert.equal(landing, null, "nothing else is on for that seat, so sign-in says so");
  });

  it("never lands on a queue the account's actions do not allow", () => {
    // Known actions without registration: Register cases leaves the rail, and the landing.
    assert.equal(at("magistrate", "kerala", FLAGS_OFF, ["orders.sign"]), null);
    assert.equal(
      at("magistrate", "kerala", FLAGS_OFF, [...REGISTRATION_ACTIONS]),
      "/employee/register-cases",
    );
  });

  it("lands scrutiny staff on their queue in a state that gives scrutiny to another seat", () => {
    // Punjab & Haryana's Ahlmad scrutinises; a sign-in holding scrutiny actions is still
    // taken as the scrutiny officer's seat, whose rail there lacks the queue.
    assert.equal(
      at("scrutiny-officer", "punjab-haryana", FLAGS_OFF, [...SCRUTINY_ACTIONS]),
      "/employee/scrutiny",
    );
  });

  it("only ever lands on a row the rail offers or the actions grant", () => {
    const roles: CourtRole[] = [
      "magistrate",
      "bench-clerk",
      "scrutiny-officer",
      "typist",
      "ahlmad",
      "post-officer",
    ];
    for (const court of ["kerala", "gujarat", "punjab-haryana"] as const) {
      for (const role of roles) {
        for (const flags of [ALL_ON, NO_HEARINGS, FLAGS_OFF]) {
          const context = { role, court, actions: [], flags };
          const landing = landingAfterSignIn(context);
          if (landing === null) continue;
          const hrefs = courtRowsOffered(context).map((row) => row.href);
          assert.ok(hrefs.includes(landing), `${role} in ${court} landed on ${landing}`);
        }
      }
    }
  });
});
