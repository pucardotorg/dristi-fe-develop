import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { toRegistrationRequest, type ApprovalDetail } from "./http";

const document = (id: string, filename: string, contentType: string) => ({
  download_url: `https://be.example/api/v1/dristi-requests/r1/documents/${id}/`,
  filename,
  content_type: contentType,
});

type RequestDocuments = NonNullable<NonNullable<ApprovalDetail["request"]>["documents"]>;

/** An advocate's registration approval, with the request's documents oldest first. */
function approval(documents: RequestDocuments): ApprovalDetail {
  return {
    id: "a1",
    request: {
      id: "r1",
      request_type: "ADVOCATE_REGISTRATION",
      data: { name: "Anjali Nair", bar_registration_id: "K/1234/2020" },
      documents,
      created_at: "2026-12-10T10:00:00Z",
    },
  };
}

describe("toRegistrationRequest", () => {
  it("shows the newest card: a resubmission adds it to the same request", () => {
    const request = toRegistrationRequest(
      approval([
        document("d1", "first-card.jpg", "image/jpeg"),
        document("d2", "corrected-card.pdf", "application/pdf"),
      ]),
    );
    assert.deepEqual(request?.photo, {
      src: "/api/v1/dristi-requests/r1/documents/d2/",
      filename: "corrected-card.pdf",
      contentType: "application/pdf",
    });
  });

  it("shows the not-uploaded picture, named as such, when there is no card", () => {
    assert.deepEqual(toRegistrationRequest(approval([]))?.photo, {
      src: "/demo/bar-id-card-not-uploaded.svg",
      filename: "bar-id-card-not-uploaded.svg",
      contentType: "image/svg+xml",
    });
  });
});
