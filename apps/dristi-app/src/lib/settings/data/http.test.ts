import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createApiClient } from "@/lib/api";

import { HttpSettingsRepository, registrationRequestOf } from "./http";

const META = { timestamp: "2026-12-17T17:57:07+05:30", app_version: "abc", spec_version: "1.0" };

function setup(results: unknown[]) {
  const urls: string[] = [];
  const fetchImpl = (async (input: RequestInfo | URL) => {
    urls.push(String(input));
    return Response.json({
      count: results.length,
      next: null,
      previous: null,
      results,
      meta: META,
    });
  }) as typeof fetch;
  const client = createApiClient({ baseUrl: "/api/v1", fetchImpl, getCsrfToken: () => "tok" });
  return { repository: new HttpSettingsRepository(client), urls };
}

const ADVOCATE_REQUEST = {
  id: "a3fa0ca8",
  request_type: "ADVOCATE_REGISTRATION",
  status: "approved",
  created_at: "2026-12-15T15:02:16Z",
  documents: [
    {
      filename: "cheque.jpeg",
      content_type: "image/jpeg",
      download_url: "https://be-rc1.dristi-dev.in/api/v1/dristi-requests/a3fa0ca8/documents/bb01/",
    },
  ],
};

describe("HttpSettingsRepository.getRegistrationDocument", () => {
  it("gives the registration's document, opened through the proxy", async () => {
    const { repository, urls } = setup([ADVOCATE_REQUEST]);
    assert.deepEqual(await repository.getRegistrationDocument(), {
      url: "/api/v1/dristi-requests/a3fa0ca8/documents/bb01/",
      contentType: "image/jpeg",
      filename: "cheque.jpeg",
    });
    assert.equal(urls[0], "/api/v1/dristi-requests");
  });

  it("gives the card on file now after a resubmission: the last one", async () => {
    const resubmitted = {
      ...ADVOCATE_REQUEST,
      documents: [
        { ...ADVOCATE_REQUEST.documents[0], filename: "rejected-card.jpeg" },
        { ...ADVOCATE_REQUEST.documents[0], filename: "new-card.jpeg" },
      ],
    };
    const document = await setup([resubmitted]).repository.getRegistrationDocument();
    assert.equal(document?.filename, "new-card.jpeg");
  });

  it("is null without a registration or a document", async () => {
    assert.equal(await setup([]).repository.getRegistrationDocument(), null);
    assert.equal(
      await setup([{ ...ADVOCATE_REQUEST, documents: [] }]).repository.getRegistrationDocument(),
      null,
    );
    assert.equal(
      await setup([
        { ...ADVOCATE_REQUEST, request_type: "OTHER" },
      ]).repository.getRegistrationDocument(),
      null,
    );
  });
});

describe("registrationRequestOf", () => {
  it("prefers the approved registration, else the latest", () => {
    const rejected = {
      request_type: "CLERK_REGISTRATION",
      status: "rejected",
      created_at: "2026-12-01",
    };
    const approved = {
      request_type: "CLERK_REGISTRATION",
      status: "approved",
      created_at: "2026-11-01",
    };
    const resubmitted = {
      request_type: "CLERK_REGISTRATION",
      status: "pending",
      created_at: "2026-12-10",
    };
    assert.equal(registrationRequestOf([rejected, approved, resubmitted]), approved);
    assert.equal(registrationRequestOf([rejected, resubmitted]), resubmitted);
  });
});
