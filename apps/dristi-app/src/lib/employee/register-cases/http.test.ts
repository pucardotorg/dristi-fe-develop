import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { ApiClient } from "@/lib/api";

import { HttpRegistrationRepository } from "./data/http";

/** A client that answers every read with `body`. */
function clientReturning(body: unknown): ApiClient {
  // Only `get` is reached by the read under test.
  return { get: async () => body } as unknown as ApiClient;
}

describe("HttpRegistrationRepository.getCaseDetail", () => {
  it("shows a cheque's amount and says which cheque a timeline step belongs to", async () => {
    const repo = new HttpRegistrationRepository(
      clientReturning({
        summary: { cheques: [{ amount: 185000 }] },
        timeline: [
          { step: "RETURNED", date: "2026-05-02", cheque_index: 1 },
          { step: "CAUSE_OF_ACTION", date: "2026-06-01", cheque_index: null },
        ],
      }),
    );
    const detail = await repo.getCaseDetail("case-1");
    assert.match(detail?.summary.cheques[0]?.amount ?? "", /1,85,000/);
    assert.deepEqual(
      detail?.timeline.map((step) => step.chequeIndex),
      [1, undefined],
    );
  });
});

describe("HttpRegistrationRepository.getCaseFile", () => {
  it("shows every mobile number of an accused, and every address, on its own line", async () => {
    const repo = new HttpRegistrationRepository(
      clientReturning({
        sections: [
          {
            id: "ACC",
            title: "Accused",
            groups: [
              {
                title: "Accused 1",
                fields: [
                  { ref: "ACC-6[0]", label: "Mobile number", value: ["+911", "+912"] },
                  {
                    ref: "ACC-8[0]",
                    label: "Addresses",
                    value: [
                      { line1: "1 Hill Road", city: "Kollam" },
                      { line1: "2 Lake Road", city: "Kochi" },
                    ],
                  },
                ],
              },
            ],
          },
        ],
        bundle: [],
      }),
    );
    const file = await repo.getCaseFile("case-1");
    const fields = file?.sections[0]?.groups[0]?.fields ?? [];
    assert.equal(fields[0]?.value, "+911\n+912");
    assert.equal(fields[1]?.value, "1 Hill Road, Kollam\n2 Lake Road, Kochi");
  });
});
