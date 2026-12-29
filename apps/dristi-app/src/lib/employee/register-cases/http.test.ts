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

describe("HttpRegistrationRepository.getCaseDetail — the synopsis", () => {
  it("reads every party, every cheque, the notices on their own and the labels", async () => {
    const repo = new HttpRegistrationRepository(
      clientReturning({
        summary: {
          parties: {
            complainants: [{ type: "INDIVIDUAL", name: "Asha" }],
            accused: [
              {
                type: "INSTITUTION",
                name: "Acme Pvt Ltd",
                persons_responsible: [{ name: "Ravi", designation: "Director" }],
              },
            ],
          },
          cheques: [
            {
              amount: 50000,
              number: "123456",
              cheque_date: "2026-01-01",
              drawn_on: { bank: "SBI", branch: "Kochi", account_number: "123456789" },
              dishonour: {
                presented_on: "2026-01-05",
                returned_on: "2026-01-07",
                return_reason: "FUNDS_INSUFFICIENT",
                return_reason_label: "Funds insufficient",
              },
            },
          ],
          demand_notices: [
            {
              dispatched_on: "2026-01-10",
              mode: "REGISTERED_POST",
              mode_label: "Registered post",
              tracking_number: "RP1",
              delivered: false,
              delivered_on: null,
              replied: null,
              returned_on: "2026-01-15",
              non_delivery_reason: "UNCLAIMED",
              non_delivery_reason_label: "Unclaimed",
            },
          ],
          cause_of_action: {
            arose_on: "2026-01-31",
            jurisdiction: { branch_of: "ACCUSED", bank_branch: "Kochi", police_station: "Fort" },
            other_complaints_pending: true,
            other_complaints: [{ court: "JMFC I", case_number: "CC 1/2026" }],
          },
          prayer: {},
        },
      }),
    );
    const summary = (await repo.getCaseDetail("case-1"))?.summary;
    assert.deepEqual(summary?.partyList?.accused[0]?.personsResponsible, [
      { name: "Ravi", designation: "Director" },
    ]);
    assert.equal(summary?.cheques[0]?.drawnOn.accountNumber, "123456789");
    assert.equal(summary?.cheques[0]?.dishonour.returnReasonLabel, "Funds insufficient");
    assert.equal(summary?.demandNotices?.[0]?.modeLabel, "Registered post");
    assert.equal(summary?.demandNotices?.[0]?.nonDeliveryReasonLabel, "Unclaimed");
    assert.equal(summary?.causeOfAction.jurisdiction.branchOf, "ACCUSED");
    assert.deepEqual(summary?.causeOfAction.otherComplaints, [
      { court: "JMFC I", caseNumber: "CC 1/2026" },
    ]);
  });

  it("reads an older backend's one line of parties as it was", async () => {
    const repo = new HttpRegistrationRepository(
      clientReturning({ summary: { parties: "A v. B", cheques: [] } }),
    );
    const summary = (await repo.getCaseDetail("case-1"))?.summary;
    assert.equal(summary?.partyList, undefined);
    assert.equal(summary?.demandNotices, undefined);
  });
});

describe("HttpRegistrationRepository.getCaseDetail — the timeline's notices", () => {
  it("says which demand notice a step belongs to, apart from the cheques", async () => {
    const repo = new HttpRegistrationRepository(
      clientReturning({
        timeline: [
          { step: "RETURNED", date: "2026-01-07", cheque_index: 1, notice_index: null },
          { step: "NOTICE_SENT", date: "2026-01-10", cheque_index: null, notice_index: 1 },
        ],
      }),
    );
    const timeline = (await repo.getCaseDetail("case-1"))?.timeline ?? [];
    assert.deepEqual(
      timeline.map((step) => [step.chequeIndex, step.noticeIndex]),
      [
        [1, undefined],
        [undefined, 1],
      ],
    );
  });
});
