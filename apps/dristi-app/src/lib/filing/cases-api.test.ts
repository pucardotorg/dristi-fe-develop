import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ApiError, createApiClient } from "@/lib/api";

import {
  caseDocumentType,
  caseFilingErrorMessage,
  documentPatch,
  isCaseNotYetSaved,
} from "./data/cases-api";
import { isUnansweredFlagsError } from "./data/correction-errors";
import { createCaseFilingApi } from "./data/http";

const META = {
  timestamp: "2026-10-27T10:00:00+05:30",
  app_version: "abc",
  spec_version: "1.0",
};

type Call = { url: string; method: string; body: unknown; raw: unknown };

/** The case-filing API over the real API client, answered by `respond`. */
function setup(respond: (call: Call) => Response) {
  const calls: Call[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const call = {
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
      raw: init?.body,
    };
    calls.push(call);
    return respond(call);
  }) as typeof fetch;
  const client = createApiClient({
    baseUrl: "/api/v1",
    fetchImpl,
    getCsrfToken: () => "tok",
  });
  return { cases: createCaseFilingApi(client), calls };
}

const httpError = (status: number, codes: string[]) =>
  new ApiError({ kind: "http", status, message: "x", codes });

describe("caseDocumentType", () => {
  it("maps each upload slot to the backend's document type", () => {
    assert.equal(caseDocumentType("cheque-front"), "BOUNCED_CHEQUE");
    assert.equal(caseDocumentType("delivery-proof"), "PROOF_OF_DELIVERY_OF_DEMAND_NOTICE");
    assert.equal(caseDocumentType("poa"), "POA_DOCUMENT");
    assert.equal(caseDocumentType("other"), "OTHER_SUPPORTING_DOCUMENT");
    assert.equal(caseDocumentType("id-proof"), "IDENTITY_PROOF");
    assert.equal(caseDocumentType("supporting"), "PROOF_OF_TRANSACTION");
  });
});

describe("startDraft", () => {
  it("opens a cheque bounce draft and returns its session id as the case id", async () => {
    const { cases, calls } = setup(() =>
      Response.json(
        { draft_session_id: "c0ffee", case_type: "CHEQUE_BOUNCE", meta: META },
        { status: 201 },
      ),
    );
    assert.deepEqual(await cases.startDraft(), { caseId: "c0ffee" });
    assert.equal(calls[0].url, "/api/v1/cases");
    assert.equal(calls[0].method, "POST");
    assert.deepEqual(calls[0].body, { case_type: "CHEQUE_BOUNCE" });
  });

  it("refuses a response without a draft session id", async () => {
    const { cases } = setup(() => Response.json({ meta: META }, { status: 201 }));
    await assert.rejects(cases.startDraft());
  });
});

describe("uploadDocument", () => {
  it("posts the file and its type as multipart to the case", async () => {
    const { cases, calls } = setup(() =>
      Response.json(
        {
          case_id: "c0ffee",
          case_document_id: "doc-1",
          document_id: "file-1",
          document_type: "BOUNCED_CHEQUE",
          meta: META,
        },
        { status: 201 },
      ),
    );
    const saved = await cases.uploadDocument(
      "c0ffee",
      new Blob(["%PDF"], { type: "application/pdf" }),
      "cheque.pdf",
      "BOUNCED_CHEQUE",
    );
    assert.deepEqual(saved, {
      caseId: "c0ffee",
      caseDocumentId: "doc-1",
      documentType: "BOUNCED_CHEQUE",
    });
    assert.equal(calls[0].url, "/api/v1/cases/c0ffee/case-documents");
    assert.ok(calls[0].raw instanceof FormData);
    const form = calls[0].raw as FormData;
    assert.equal(form.get("document_type"), "BOUNCED_CHEQUE");
    assert.equal((form.get("file") as File).name, "cheque.pdf");
    assert.equal(form.has("is_digital"), false);
    assert.equal(form.has("display_name"), false);
  });

  it("sends whether the file is digital and the filer's name for it", async () => {
    const { cases, calls } = setup(() =>
      Response.json({ case_id: "c", case_document_id: "d", meta: META }, { status: 201 }),
    );
    await cases.uploadDocument("c", new Blob(["x"]), "x.pdf", "OTHER_SUPPORTING_DOCUMENT", {
      isDigital: false,
      displayName: "  Bank statement ",
    });
    const form = calls[0].raw as FormData;
    assert.equal(form.get("is_digital"), "false");
    assert.equal(form.get("display_name"), "Bank statement");
  });

  it("leaves out a blank name", async () => {
    const { cases, calls } = setup(() =>
      Response.json({ case_id: "c", case_document_id: "d", meta: META }, { status: 201 }),
    );
    await cases.uploadDocument("c", new Blob(["x"]), "x.pdf", "OTHER_SUPPORTING_DOCUMENT", {
      displayName: "   ",
    });
    assert.equal((calls[0].raw as FormData).has("display_name"), false);
  });

  it("encodes the case id in the path", async () => {
    const { cases, calls } = setup(() =>
      Response.json({ case_id: "a/b", case_document_id: "d", meta: META }, { status: 201 }),
    );
    await cases.uploadDocument("a/b", new Blob(["x"]), "x.pdf", "RETURN_MEMO");
    assert.equal(calls[0].url, "/api/v1/cases/a%2Fb/case-documents");
  });
});

describe("document links", () => {
  it("uploads a complainant's document already linked to them", async () => {
    const { cases, calls } = setup(() =>
      Response.json({ case_id: "c", case_document_id: "d", meta: META }, { status: 201 }),
    );
    await cases.uploadDocument("c", new Blob(["x"]), "id.pdf", "IDENTITY_PROOF", {
      caseParticipantId: "p-1",
    });
    assert.equal((calls[0].raw as FormData).get("case_participant_id"), "p-1");
  });

  it("patches a saved document's link and details", async () => {
    const { cases, calls } = setup(() => Response.json({ meta: META }));
    await cases.updateDocument("case-1", "doc/1", { case_participant_id: "p-1" });
    assert.equal(calls[0].url, "/api/v1/cases/case-1/case-documents/doc%2F1");
    assert.equal(calls[0].method, "PATCH");
    assert.deepEqual(calls[0].body, { case_participant_id: "p-1" });
  });

  it("builds a patch of only what changed, clearing a blank name", () => {
    assert.deepEqual(documentPatch({ isDigital: true }), { is_digital: true });
    assert.deepEqual(documentPatch({ displayName: "  " }), { display_name: null });
    assert.deepEqual(documentPatch({ displayName: " Ledger " }), { display_name: "Ledger" });
    assert.deepEqual(documentPatch({ caseParticipantId: undefined }), {
      case_participant_id: null,
    });
  });

  it("uploads a notice paper already linked to its notice's evidence", async () => {
    const { cases, calls } = setup(() =>
      Response.json({ case_id: "c", case_document_id: "d", meta: META }, { status: 201 }),
    );
    await cases.uploadDocument(
      "c",
      new Blob(["x"]),
      "ad.pdf",
      "PROOF_OF_DELIVERY_OF_DEMAND_NOTICE",
      {
        caseEvidenceId: "ev-1",
      },
    );
    assert.equal((calls[0].raw as FormData).get("case_evidence_id"), "ev-1");
  });

  it("leaves case_evidence_id off an upload with no notice", async () => {
    const { cases, calls } = setup(() =>
      Response.json({ case_id: "c", case_document_id: "d", meta: META }, { status: 201 }),
    );
    await cases.uploadDocument("c", new Blob(["x"]), "chq.pdf", "BOUNCED_CHEQUE");
    assert.equal((calls[0].raw as FormData).has("case_evidence_id"), false);
  });

  it("patches a notice paper's link, and null removes it", () => {
    assert.deepEqual(documentPatch({ caseEvidenceId: "ev-1" }), { case_evidence_id: "ev-1" });
    assert.deepEqual(documentPatch({ caseEvidenceId: undefined }), { case_evidence_id: null });
  });
});

describe("deleteDocument", () => {
  it("deletes the case document by its own id", async () => {
    const { cases, calls } = setup(() => new Response(null, { status: 204 }));
    await cases.deleteDocument("case-1", "doc-1");
    assert.equal(calls[0].url, "/api/v1/cases/case-1/case-documents/doc-1");
    assert.equal(calls[0].method, "DELETE");
  });
});

describe("parties", () => {
  const party = {
    person: { name: "Asha" },
    addresses: [{ line1: "12 MG Road" }],
    is_party_in_person: false,
    additional_details: {},
  };

  it("adds a complainant or an accused on the role's own path", async () => {
    const { cases, calls } = setup(() =>
      Response.json(
        { case_participant_id: "p1", institution_id: "i1", role: "ACCUSED", meta: META },
        { status: 201 },
      ),
    );
    assert.deepEqual(await cases.addParty("c0ffee", "accused", party), {
      participantId: "p1",
      institutionId: "i1",
    });
    assert.equal(calls[0].url, "/api/v1/cases/c0ffee/accused");
    assert.equal(calls[0].method, "POST");
    assert.deepEqual(calls[0].body, party);
  });

  it("refuses a response without a participant id", async () => {
    const { cases } = setup(() => Response.json({ meta: META }, { status: 201 }));
    await assert.rejects(cases.addParty("c0ffee", "complainants", party));
  });

  it("patches and removes a participant by its own id", async () => {
    const { cases, calls } = setup((call) =>
      call.method === "DELETE"
        ? new Response(null, { status: 204 })
        : Response.json({ case_participant_id: "p1", meta: META }),
    );
    await cases.updateParticipant("case-1", "p1", {
      name_at_filing: "Asha",
      gender_at_filing: null,
      age_at_filing: null,
      mobile_numbers: [],
      addresses: [],
      is_party_in_person: false,
      additional_details: {},
    });
    await cases.removeParticipant("case-1", "p1");
    assert.equal(calls[0].url, "/api/v1/cases/case-1/case-participants/p1");
    assert.equal(calls[0].method, "PATCH");
    assert.equal(calls[1].url, "/api/v1/cases/case-1/case-participants/p1");
    assert.equal(calls[1].method, "DELETE");
  });
});

describe("advocates", () => {
  it("searches approved advocates and reads the page of results", async () => {
    const { cases, calls } = setup(() =>
      Response.json({
        count: 1,
        next: null,
        previous: null,
        results: [{ id: "adv-1", name: "Anitha R", bar_registration_id: "K/0421/2004" }],
        meta: META,
      }),
    );
    assert.deepEqual(await cases.searchAdvocates(" K/04 "), [
      { id: "adv-1", name: "Anitha R", barNumber: "K/0421/2004" },
    ]);
    assert.equal(calls[0].url, "/api/v1/advocates?search=K%2F04");
  });

  it("does not search on fewer than two characters", async () => {
    const { cases, calls } = setup(() => Response.json({ results: [], meta: META }));
    assert.deepEqual(await cases.searchAdvocates(" o "), []);
    assert.equal(calls.length, 0);
  });

  it("searches on two characters, for a short name", async () => {
    const { cases, calls } = setup(() => Response.json({ results: [], meta: META }));
    await cases.searchAdvocates("om");
    assert.equal(calls[0].url, "/api/v1/advocates?search=om");
  });

  it("adds one advocate for several clients and returns the representations", async () => {
    const { cases, calls } = setup(() =>
      Response.json(
        { representation_ids: ["r1", "r2"], advocate_id: "adv-1", meta: META },
        { status: 201 },
      ),
    );
    assert.deepEqual(await cases.addAdvocate("c0ffee", "adv-1", ["p1", "p2"]), ["r1", "r2"]);
    assert.equal(calls[0].url, "/api/v1/cases/c0ffee/advocates");
    assert.deepEqual(calls[0].body, {
      advocate_id: "adv-1",
      client_participant_ids: ["p1", "p2"],
    });
  });

  it("ends a representation by its own id", async () => {
    const { cases, calls } = setup(() => new Response(null, { status: 204 }));
    await cases.endRepresentation("case-1", "r1");
    assert.equal(calls[0].url, "/api/v1/cases/case-1/representations/r1");
    assert.equal(calls[0].method, "DELETE");
  });
});

describe("PoA holders", () => {
  it("adds a holder for the parties they act for and returns the mandates", async () => {
    const { cases, calls } = setup(() =>
      Response.json(
        {
          case_participant_id: "h1",
          poa_mandate_ids: ["m1"],
          role: "POA_HOLDER",
          meta: META,
        },
        { status: 201 },
      ),
    );
    const holder = {
      person: { name: "Suresh Patel" },
      address: { line1: "12 MG Road" },
      represented_participant_ids: ["p1"],
      additional_details: {},
    };
    assert.deepEqual(await cases.addPoaHolder("c0ffee", holder), {
      participantId: "h1",
      mandateIds: ["m1"],
    });
    assert.equal(calls[0].url, "/api/v1/cases/c0ffee/poa-holders");
    assert.deepEqual(calls[0].body, holder);
  });

  it("revokes a mandate by its own id", async () => {
    const { cases, calls } = setup(() => new Response(null, { status: 204 }));
    await cases.revokePoaMandate("case-1", "m1");
    assert.equal(calls[0].url, "/api/v1/cases/case-1/poa-mandates/m1");
    assert.equal(calls[0].method, "DELETE");
  });
});

describe("caseFilingErrorMessage", () => {
  it("names a submitted case before anything else", () => {
    assert.match(caseFilingErrorMessage(httpError(409, ["E07001"])), /submitted/);
  });

  it("says a document type is not accepted", () => {
    assert.match(caseFilingErrorMessage(httpError(400, ["E07002"])), /doesn't accept/);
  });

  it("says a witness is already on this side by its current code", () => {
    assert.match(caseFilingErrorMessage(httpError(409, ["E07032"])), /already a witness/);
    assert.doesNotMatch(caseFilingErrorMessage(httpError(409, ["E07017"])), /already a witness/);
  });

  it("explains a notice paper that couldn't be linked to its notice", () => {
    assert.match(caseFilingErrorMessage(httpError(400, ["E07031"])), /no longer on the case/);
    for (const code of ["E07029", "E07030"]) {
      assert.match(caseFilingErrorMessage(httpError(400, [code])), /attached to its demand notice/);
    }
  });

  it("reads 404 as an expired or missing draft", () => {
    assert.match(caseFilingErrorMessage(httpError(404, [])), /no longer on the court's server/);
  });

  it("names the 15 MB limit the upload screens check for a file too large", () => {
    assert.match(caseFilingErrorMessage(httpError(413, [])), /up to 15 MB/);
  });

  it("reads 401 and 403 as an ended session", () => {
    assert.match(caseFilingErrorMessage(httpError(401, [])), /Sign in again/);
    assert.match(caseFilingErrorMessage(httpError(403, [])), /Sign in again/);
  });

  it("reports no connection for network failures and timeouts", () => {
    const offline = new ApiError({ kind: "network", message: "x" });
    assert.match(caseFilingErrorMessage(offline), /couldn't reach/);
  });

  it("uses the backend's message for the file otherwise", () => {
    const refused = new ApiError({
      kind: "http",
      status: 400,
      message: "Bad request",
      fieldErrors: { file: ["Upload a PDF, JPEG or PNG."] },
    });
    assert.equal(caseFilingErrorMessage(refused), "Upload a PDF, JPEG or PNG.");
  });
});

describe("isCaseNotYetSaved", () => {
  it("is true for a 404: the case has nothing saved on it yet", () => {
    assert.equal(isCaseNotYetSaved(httpError(404, [])), true);
  });

  it("is false for other HTTP errors, which are real read failures", () => {
    assert.equal(isCaseNotYetSaved(httpError(500, [])), false);
    assert.equal(isCaseNotYetSaved(httpError(403, [])), false);
  });

  it("is false for a network failure, timeout or aborted read", () => {
    assert.equal(isCaseNotYetSaved(new ApiError({ kind: "network", message: "x" })), false);
    assert.equal(isCaseNotYetSaved(new ApiError({ kind: "timeout", message: "x" })), false);
    assert.equal(isCaseNotYetSaved(new ApiError({ kind: "aborted", message: "x" })), false);
  });

  it("is false for anything that is not an ApiError", () => {
    assert.equal(isCaseNotYetSaved(new Error("Case not found.")), false);
    assert.equal(isCaseNotYetSaved({ status: 404 }), false);
    assert.equal(isCaseNotYetSaved(null), false);
  });
});

describe("listReturnedFilings", () => {
  it("lists returned cases from the status filter, with their defect counts", async () => {
    const { cases, calls } = setup((call) => {
      if (call.url.includes("/corrections")) {
        return Response.json({ flags: [{}, {}], document_issues: [{}] });
      }
      return Response.json({
        count: 1,
        next: null,
        previous: null,
        results: [{ case_id: "c-1", filing_number: "F/1", party_title: "A vs B" }],
      });
    });
    const rows = await cases.listReturnedFilings();
    assert.deepEqual(rows, [
      {
        id: "c-1",
        filingNumber: "F/1",
        parties: "A vs B",
        caseType: "S138 of NIA",
        defectCount: 3,
      },
    ]);
    // The list call carried the PENDING_CORRECTION status filter.
    assert.ok(calls[0].url.includes("status=PENDING_CORRECTION"));
  });

  it("shows the row with count 0 when the corrections read fails", async () => {
    const { cases } = setup((call) => {
      if (call.url.includes("/corrections")) return new Response("nope", { status: 500 });
      return Response.json({
        count: 1,
        next: null,
        previous: null,
        results: [{ case_id: "c-2", filing_number: "F/2", party_title: "C vs D" }],
      });
    });
    const rows = await cases.listReturnedFilings();
    assert.equal(rows[0]?.defectCount, 0);
  });
});

describe("getCorrections", () => {
  it("maps flagged fields and document issues, with reason codes as labels", async () => {
    const { cases } = setup(() =>
      Response.json({
        open: true,
        mode: "MARKED",
        round: 2,
        comment: "",
        flags: [
          {
            id: "f1",
            target_type: "FIELD",
            target_ref: "CHQ-1[0]",
            target_label: "Cheque date",
            section_id: "CHQ",
            reason_code: "",
            note: "Wrong date",
          },
        ],
        document_issues: [
          {
            id: "f2",
            target_type: "DOCUMENT",
            target_ref: "doc-9",
            target_label: "Cheque scan",
            section_id: "DCM",
            reason_code: "BLURRY_UNREADABLE",
            note: "",
          },
        ],
      }),
    );
    const c = await cases.getCorrections("c-1");
    assert.ok(c);
    assert.equal(c.open, true);
    assert.equal(c.round, 2);
    assert.deepEqual(c.flags, [
      {
        id: "f1",
        ref: "CHQ-1[0]",
        kind: "field",
        label: "Cheque date",
        section: "CHQ",
        reason: null,
        note: "Wrong date",
        answer: null,
        answered: false,
        answerKind: null,
        directAnswers: [],
        autoMarkedBy: null,
      },
    ]);
    assert.deepEqual(c.documentIssues, [
      {
        id: "f2",
        ref: "doc-9",
        kind: "document",
        label: "Cheque scan",
        section: "DCM",
        reason: "Blurry / unreadable",
        note: "",
        answer: null,
        answered: false,
        answerKind: null,
        directAnswers: [],
        autoMarkedBy: null,
      },
    ]);
  });

  it("reads whether each flag is answered from its status, not from its last response", async () => {
    const response = (kind: string, note = "") => ({
      kind,
      note,
      value_after: null,
      document_id: null,
      responded_at: "2026-12-07T10:00:00+05:30",
      contested: kind === "EXPLAINED",
    });
    const { cases } = setup(() =>
      Response.json({
        open: true,
        mode: "MARKED",
        round: 2,
        comment: "",
        flags: [
          {
            id: "kept",
            target_type: "FIELD",
            target_ref: "CHQ-3[0]",
            status: "RESPONDED",
            response: response("EXPLAINED", "Matches the cheque."),
            answers: ["EXPLAINED"],
          },
          // Corrected, then the value was put back: the response stays, the flag is open.
          {
            id: "put-back",
            target_type: "FIELD",
            target_ref: "CHQ-1[0]",
            status: "RAISED",
            response: response("CORRECTED"),
            answers: ["EXPLAINED"],
          },
          {
            id: "oath",
            target_type: "OATH",
            target_ref: "oath-1",
            status: "RESPONDED",
            response: response("WILL_RERECORD"),
            answers: ["WILL_RERECORD", "EXPLAINED"],
          },
        ],
        document_issues: [],
      }),
    );
    const c = await cases.getCorrections("c-1");
    assert.ok(c);
    const [kept, putBack, oath] = c.flags;
    assert.equal(kept?.answered, true);
    assert.equal(kept?.answerKind, "explained");
    assert.equal(kept?.answer, "Matches the cheque.");
    assert.equal(putBack?.answered, false);
    assert.equal(putBack?.answerKind, null);
    assert.equal(putBack?.answer, null);
    assert.equal(oath?.kind, "oath");
    assert.equal(oath?.answered, true);
    assert.equal(oath?.answerKind, "will-rerecord");
    assert.equal(oath?.answer, null);
    assert.deepEqual(oath?.directAnswers, ["will-rerecord", "explained"]);
  });

  it("counts a date the chain marked as answered once its source is", async () => {
    const { cases } = setup(() =>
      Response.json({
        open: true,
        mode: "MARKED",
        round: 2,
        comment: "",
        flags: [
          {
            id: "src",
            target_type: "FIELD",
            target_ref: "CHQ-8[0]",
            status: "RESPONDED",
            response: { kind: "CORRECTED", note: "" },
          },
          {
            id: "down",
            target_type: "FIELD",
            target_ref: "CHQ-9[0]",
            status: "RAISED",
            auto_marked_by: "src",
          },
          {
            id: "orphan",
            target_type: "FIELD",
            target_ref: "JUR-10",
            status: "RAISED",
            auto_marked_by: "missing",
          },
        ],
        document_issues: [],
      }),
    );
    const c = await cases.getCorrections("c-1");
    assert.ok(c);
    assert.deepEqual(
      c.flags.map((flag) => [flag.id, flag.answered, flag.autoMarkedBy]),
      [
        ["src", true, null],
        ["down", true, "src"],
        ["orphan", false, "missing"],
      ],
    );
  });

  it("answers null (not found), not an error, on a 404", async () => {
    const { cases } = setup(() => new Response("no", { status: 404 }));
    assert.equal(await cases.getCorrections("nope"), null);
  });
});

describe("explainFlag / submitCorrections", () => {
  it("posts the explanation note to the flag's explain endpoint", async () => {
    const { cases, calls } = setup(() => Response.json({}));
    await cases.explainFlag("c-1", "flag-9", "the date is right");
    assert.equal(calls[0].method, "POST");
    assert.ok(calls[0].url.includes("/corrections/flag-9/explain"));
    assert.deepEqual(calls[0].body, { note: "the date is right" });
  });

  it("submits the corrections and returns where the case went", async () => {
    const { cases, calls } = setup(() =>
      Response.json({ case_status: "PENDING_SIGN", workflow_version: 3 }),
    );
    const result = await cases.submitCorrections("c-1");
    assert.ok(calls[0].url.includes("/corrections/submit"));
    assert.deepEqual(result, { caseStatus: "PENDING_SIGN" });
  });

  it("posts a flagged oath's re-record answer to its rerecord endpoint", async () => {
    const { cases, calls } = setup(() => Response.json({ kind: "WILL_RERECORD" }, { status: 201 }));
    await cases.rerecordOath("c-1", "flag-oath");
    assert.equal(calls[0].method, "POST");
    assert.ok(calls[0].url.includes("/cases/c-1/corrections/flag-oath/rerecord"));
  });

  it("refuses a resubmit with unanswered flags as UnansweredFlagsError, naming them", async () => {
    const ids = ["11111111-1111-1111-1111-111111111111", "22222222-2222-2222-2222-222222222222"];
    const { cases } = setup(() =>
      Response.json(
        {
          errors: [
            {
              code: "E09022",
              message: `Answer every flag before resubmitting. 2 not answered: ${ids.join(", ")}.`,
            },
          ],
          meta: META,
        },
        { status: 409 },
      ),
    );
    await assert.rejects(cases.submitCorrections("c-1"), (error: unknown) => {
      assert.ok(isUnansweredFlagsError(error));
      assert.deepEqual(error.flagIds, ids);
      return true;
    });
  });

  it("passes any other refusal through unchanged", async () => {
    const { cases } = setup(() =>
      Response.json(
        { errors: [{ code: "E09012", message: "Make a change before resubmitting." }] },
        { status: 409 },
      ),
    );
    await assert.rejects(cases.submitCorrections("c-1"), (error: unknown) => {
      assert.ok(error instanceof ApiError);
      assert.ok(error.hasCode("E09012"));
      return true;
    });
  });
});

describe("replaceDocument", () => {
  it("posts the new file to the document's replace endpoint", async () => {
    const { cases, calls } = setup(() => Response.json({ case_document_id: "doc-1" }));
    await cases.replaceDocument("case-1", "doc-1", new Blob(["x"]), "new.pdf");
    assert.equal(calls[0].method, "POST");
    assert.ok(calls[0].url.includes("/cases/case-1/case-documents/doc-1/replace"));
  });
});
