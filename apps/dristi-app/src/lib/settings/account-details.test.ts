import { describe, it } from "node:test";
import assert from "node:assert/strict";

import type { CurrentAccount } from "@/lib/auth";

import { accountDetailsOf } from "./account-details";

const BASE: CurrentAccount = {
  role: "LITIGANT",
  name: "Ashish Acharekar",
  mobile: "9769000001",
  email: null,
  barNumber: null,
  hasCurrentTerms: true,
};

describe("accountDetailsOf", () => {
  it("gives an advocate the Bar registration number and approval", () => {
    assert.deepEqual(
      accountDetailsOf({
        ...BASE,
        role: "ADVOCATE",
        name: "M.S Dhoni",
        barNumber: "MS/0001",
        approvalStatus: "ACCEPTED",
      }),
      {
        kind: "advocate",
        name: "M.S Dhoni",
        registrationNumber: "MS/0001",
        approvalStatus: "ACCEPTED",
      },
    );
  });

  it("gives a clerk the clerk registration number, never a Bar number", () => {
    assert.deepEqual(
      accountDetailsOf({
        ...BASE,
        role: "CLERK",
        name: "Virat Kohli",
        barNumber: "MS/0001",
        clerkNumber: "VK/0001",
        approvalStatus: "ACCEPTED",
      }),
      {
        kind: "clerk",
        name: "Virat Kohli",
        registrationNumber: "VK/0001",
        approvalStatus: "ACCEPTED",
      },
    );
  });

  it("gives a litigant and a power of attorney no details", () => {
    for (const role of ["LITIGANT", "POWER_OF_ATTORNEY"] as const) {
      assert.deepEqual(accountDetailsOf({ ...BASE, role, approvalStatus: "ACCEPTED" }), {
        kind: "litigant",
        name: "Ashish Acharekar",
        registrationNumber: null,
        approvalStatus: null,
      });
    }
  });

  it("treats a blank name or missing fields as unknown", () => {
    assert.deepEqual(accountDetailsOf({ ...BASE, role: "ADVOCATE", name: "  " }), {
      kind: "advocate",
      name: null,
      registrationNumber: null,
      approvalStatus: null,
    });
  });
});
