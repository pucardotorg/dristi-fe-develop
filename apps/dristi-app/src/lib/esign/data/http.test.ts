import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createApiClient } from "@/lib/api";

import { HttpEsignRepository } from "./http";

const META = { timestamp: "2026-12-18T12:44:04+05:30", app_version: "abc", spec_version: "1.0" };
const UUID = "3fa85f64-5717-4562-b3fc-2c963f66afa6";

describe("HttpEsignRepository.retrySigning", () => {
  it("posts to the attempt's _retry with no body and reads the form like _esign", async () => {
    const calls: { url: string; method: string | undefined; body: unknown }[] = [];
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), method: init?.method, body: init?.body });
      return Response.json(
        {
          transaction_id: UUID,
          expires_at: "2026-12-18T12:59:04.241Z",
          completion: "callback",
          action_url: "https://esign.cdac.in/esign2.1/signdoc",
          form_method: "POST",
          form_fields: { eSignRequest: "<Esign/>", aspTxnID: "esign-1" },
          meta: META,
        },
        { status: 200 },
      );
    }) as typeof fetch;
    const client = createApiClient({ baseUrl: "/api/v1", fetchImpl, getCsrfToken: () => "tok" });

    const request = await new HttpEsignRepository(client).retrySigning(UUID);

    assert.equal(calls.length, 1);
    assert.match(calls[0].url, new RegExp(`/api/v1/esign/transactions/${UUID}/_retry`));
    assert.equal(calls[0].method, "POST");
    assert.equal(calls[0].body ?? null, null);
    assert.equal(request.transactionId, UUID);
    assert.equal(request.expiresAt, "2026-12-18T12:59:04.241Z");
    assert.equal(request.url, "https://esign.cdac.in/esign2.1/signdoc");
  });
});
