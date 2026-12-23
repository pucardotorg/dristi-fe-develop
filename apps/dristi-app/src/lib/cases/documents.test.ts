import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  caseFileNamedFor,
  documentsFile,
  documentsNamedFor,
  documentTypeShown,
  withProvisionalIds,
} from "./documents";
import { caseFileDocIdForRegister } from "./case-file-digital";
import { SandboxCasesRepository } from "./data/sandbox";
import { hearingsFile } from "./hearings";
import { findCaseRecord } from "./party-cases";

describe("A document's number is the id it was stored under (DOC-15)", () => {
  it("is the stored id once on the record, and none while a draft or a bail bond", () => {
    const record = findCaseRecord("c-1001");
    assert.ok(record);
    const [stored] = documentsFile(record).documents.filter(
      (document) => document.submissionStatus === "submitted" && document.type !== "bail-bond",
    );
    assert.ok(stored);
    const draft = { ...stored, id: "draft", submissionStatus: "draft" as const };
    const bond = { ...stored, id: "bond", type: "bail-bond" as const };
    const [numbered, unnumbered, bondRow] = withProvisionalIds([stored, draft, bond]);
    assert.equal(numbered.provisionalId, stored.filingId);
    assert.doesNotMatch(numbered.provisionalId ?? "", /^DOC-/);
    assert.equal(unnumbered.provisionalId, null);
    assert.equal(bondRow.provisionalId, null);
  });
});

describe("A document's title is its name in the case file (DOC-10)", () => {
  it("the featured case's filing papers, vakalatnama and bail bond read as the case file names them", async () => {
    const record = findCaseRecord("c-1001");
    assert.ok(record);
    const names = new Set(
      (await new SandboxCasesRepository().getCaseFile(record.id)).map((doc) => doc.name),
    );
    const titles = documentsFile(record).documents.map((document) => document.title);
    for (const title of [
      "Cheque",
      "Cheque return memo",
      "Legal demand notice",
      "Proof of dispatch of demand notice",
      "Vakalatnama - Sunil Varghese",
      "Bail bond - Anand Traders",
    ]) {
      assert.ok(titles.includes(title), `Documents lists ${title}`);
      assert.ok(names.has(title), `the case file names ${title}`);
    }
  });

  it("a vakalatnama is named after the litigant its advocate stands for", () => {
    const record = findCaseRecord("c-1002");
    assert.ok(record);
    const titles = documentsFile(record)
      .documents.filter((document) => document.type === "vakalatnama")
      .map((document) => document.title);
    assert.deepEqual(titles, [
      `Vakalatnama - ${record.parties.complainant}`,
      `Vakalatnama - ${record.parties.accused}`,
    ]);
  });
});

describe("A document's type is what it is (DOC-12)", () => {
  it("fixed for vakalatnamas, bail bonds and recorded statements", () => {
    assert.equal(
      documentTypeShown({ type: "vakalatnama", source: "filing", title: "Vakalatnama - A" }),
      "Vakalatnama",
    );
    assert.equal(
      documentTypeShown({ type: "bail-bond", source: "bail-bond", title: "Bail bond - A" }),
      "Bail bond",
    );
    assert.equal(
      documentTypeShown({
        type: "deposition",
        source: "recording-statements",
        title: "Deposition of PW-1",
      }),
      "Recorded statement",
    );
  });

  it("the type the filer chose when submitted directly", () => {
    assert.equal(
      documentTypeShown({
        type: "affidavit",
        source: "submission",
        title: "Chief affidavit of PW-2",
      }),
      "Affidavit",
    );
  });

  it("the upload slot or field, which is its title, when filed with the complaint or an application", () => {
    assert.equal(
      documentTypeShown({ type: "filing", source: "filing", title: "Cheque" }),
      "Cheque",
    );
    assert.equal(
      documentTypeShown({ type: "application", source: "application", title: "Proof of solvency" }),
      "Proof of solvency",
    );
  });
});

describe("Documents lists every source in §10.1 (DOC-07)", () => {
  it("lists the joining vakalatnama, payment receipts and a bail bond's attachment", () => {
    const record = findCaseRecord("c-1001");
    assert.ok(record);
    const documents = documentsFile(record).documents;
    const from = (source: string) => documents.filter((document) => document.source === source);

    const joined = from("join-case");
    assert.deepEqual(
      joined.map((document) => [document.title, documentTypeShown(document)]),
      [["Vakalatnama - Anand Traders", "Vakalatnama"]],
    );

    const receipts = from("payment");
    assert.equal(receipts.length, 4);
    for (const receipt of receipts) {
      assert.equal(documentTypeShown(receipt), "Payment receipt");
      assert.equal(receipt.submittedById, "SYSTEM", receipt.title);
    }

    const attached = from("bail-bond").filter((document) => document.type !== "bail-bond");
    assert.deepEqual(
      attached.map((document) => [document.title, documentTypeShown(document)]),
      [["Surety bail bond of S. Mohanan", "Surety bail bond of S. Mohanan"]],
    );
  });
});

describe("A Section 25 (PSS Act) case names its own filing papers (DCM-P1, DCM-P2)", () => {
  const record = findCaseRecord("tw-c-88");
  assert.ok(record);
  const file = documentsFile(record);
  const titles = (caseType: "s138" | "pss25") =>
    documentsNamedFor(file, caseType).documents.map((document) => document.title);

  it("reads Debit mandate and Return memo, and names no cheque", () => {
    assert.ok(titles("pss25").includes("Debit mandate"));
    assert.ok(titles("pss25").includes("Return memo"));
    assert.ok(!titles("pss25").some((title) => /cheque/i.test(title)));
  });

  it("stays as it was where the court files the case under Section 138", () => {
    assert.deepEqual(
      titles("s138"),
      file.documents.map((document) => document.title),
    );
  });

  it("names no cheque and no cheque law in the case file, and changes no other court's", async () => {
    const papers = await new SandboxCasesRepository().getCaseFile(record.id);
    const named = caseFileNamedFor(papers, "pss25");
    assert.ok(!named.some((paper) => /cheque|negotiable|NI Act/i.test(paper.name)));
    assert.deepEqual(
      named.map((paper) => paper.id),
      papers.map((paper) => paper.id),
    );
    assert.equal(caseFileNamedFor(papers, "s138"), papers);
  });

  it("is not taken on file under Section 138", () => {
    const summaries = hearingsFile(record).hearings.map((hearing) => hearing.summary ?? "");
    assert.ok(summaries.some((text) => text.startsWith("Complaint taken on file.")));
    assert.ok(!summaries.some((text) => /NI Act|138/.test(text)));
  });

  it("still finds the case file paper each one is", () => {
    const ids = (caseType: "s138" | "pss25") =>
      documentsNamedFor(file, caseType).documents.map(caseFileDocIdForRegister);
    assert.deepEqual(ids("pss25"), ids("s138"));
  });
});
