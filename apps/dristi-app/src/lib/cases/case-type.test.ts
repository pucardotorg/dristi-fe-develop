import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { COURT_PROFILES } from "@/lib/court/profiles";

import { caseTypeCode, caseTypeIn, caseTypeLong, caseTypeShort, showsCaseType } from "./case-type";
import { CASES } from "./fixtures";
import { applySheetFilters, CASE_TYPES, parseCasesQuery } from "./query";
import { adoptAddedColumns, DEFAULT_COLUMN_ORDER } from "./table-columns";

describe("case type (PSS-01, PSS-02)", () => {
  it("reads a record without a type as a Section 138 case", () => {
    assert.equal(caseTypeCode({}), "s138");
    assert.equal(caseTypeCode({ caseType: "pss25" }), "pss25");
  });

  it("names each type by its short title on screens and its long title in documents", () => {
    assert.equal(caseTypeShort("s138"), "S-138, NI Act");
    assert.equal(caseTypeShort("pss25"), "S-25, PSS Act");
    assert.equal(
      caseTypeLong("pss25"),
      "Section 25 of the Payment and Settlement Systems Act, 2007",
    );
    // A Section 138 case's papers keep the words they already print.
    assert.equal(caseTypeLong("s138"), "Section 138, Negotiable Instruments Act");
  });

  it("offers PSS in Gujarat and Punjab & Haryana, not Kerala (PSS-04)", () => {
    assert.deepEqual(COURT_PROFILES.kerala.caseTypes, ["s138"]);
    assert.deepEqual(COURT_PROFILES.gujarat.caseTypes, ["s138", "pss25"]);
    assert.deepEqual(COURT_PROFILES["punjab-haryana"].caseTypes, ["s138", "pss25"]);
  });

  it("names the type only where a court hears more than one", () => {
    assert.equal(showsCaseType(COURT_PROFILES.kerala.caseTypes), false);
    assert.equal(showsCaseType(COURT_PROFILES.gujarat.caseTypes), true);
  });

  it("files a PSS case seen in a single-type court as that court's type", () => {
    assert.equal(caseTypeIn({ caseType: "pss25" }, ["s138"]), "s138");
    assert.equal(caseTypeIn({ caseType: "pss25" }, ["s138", "pss25"]), "pss25");
    assert.equal(caseTypeIn({}, ["s138", "pss25"]), "s138");
  });
});

describe("cases list type filter", () => {
  const now = Date.parse("2026-08-11");

  it("lists both types by their short titles", () => {
    assert.deepEqual(
      CASE_TYPES.map((type) => type.label),
      ["S-138, NI Act", "S-25, PSS Act"],
    );
  });

  it("keeps only the cases of the ticked type", () => {
    const pss = applySheetFilters(CASES, { ...parseCasesQuery({}), type: ["pss25"] }, now);
    assert.ok(pss.length > 0);
    assert.ok(pss.every((record) => record.caseType === "pss25"));
    const s138 = applySheetFilters(CASES, { ...parseCasesQuery({}), type: ["s138"] }, now);
    assert.ok(s138.every((record) => record.caseType !== "pss25"));
  });

  it("treats both types ticked as no filter", () => {
    assert.deepEqual(parseCasesQuery({ type: ["s138", "pss25"] }).type, []);
    assert.deepEqual(parseCasesQuery({ type: ["pss25"] }).type, ["pss25"]);
  });
});

describe("Case type column for people who saved their columns before it existed", () => {
  it("shows it beside the case number", () => {
    const saved = ["caseNumber", "caseName", "stage", "advocates", "nextHearing"];
    const adopted = adoptAddedColumns(saved, {
      visible: ["caseName", "stage"],
      order: [...DEFAULT_COLUMN_ORDER.filter((id) => id !== "caseType"), "caseType"],
    });
    assert.ok(adopted.visible.includes("caseType"));
    assert.equal(adopted.order[adopted.order.indexOf("caseNumber") + 1], "caseType");
  });

  it("leaves a saved choice that already names it alone", () => {
    const stored = { visible: ["caseName" as const], order: [...DEFAULT_COLUMN_ORDER] };
    const adopted = adoptAddedColumns(["caseNumber", "caseType", "caseName"], stored);
    assert.deepEqual(adopted, stored);
  });
});

describe("demo PSS cases", () => {
  it("are the same matters in Take action and Your Cases", async () => {
    const { CASES: TASK_CASES } = await import("@/lib/tasks/sandbox");
    const inTasks = TASK_CASES.filter((kase) => kase.caseType === "pss25").map((kase) => kase.id);
    const inCases = CASES.filter(
      (record) => record.id.startsWith("tw-") && record.caseType === "pss25",
    ).map((record) => record.id.slice(3));
    assert.ok(inTasks.length > 0);
    assert.deepEqual([...inTasks].sort(), [...inCases].sort());
  });
});

describe("documents name the statute by the case's type (PSS-02)", () => {
  const PSS = "Section 25 of the Payment and Settlement Systems Act, 2007";

  it("words a PSS case's offence line by its long title; Section 138 keeps its words", async () => {
    const { caseTypeWording } = await import("./case-type");
    assert.equal(caseTypeWording("pss25", "S. 138 of the NI Act"), PSS);
    assert.equal(caseTypeWording("s138", "S. 138 of the NI Act"), "S. 138 of the NI Act");
  });

  it("carries it into the court's papers", async () => {
    const { DELAY_CONDONATION_QUEUE, buildDelayCondonationDocument } =
      await import("@/lib/employee/delay-condonation");
    const { RESCHEDULING_QUEUE, buildReschedulingDocument } =
      await import("@/lib/employee/rescheduling-request");
    const { PROCESS_LINE, buildProcessDocument } = await import("@/lib/employee/sign-process");
    const offence = (facts: { term: string; value: string }[]) =>
      facts.find((fact) => fact.term === "Offence")?.value;

    const delay = DELAY_CONDONATION_QUEUE[0];
    assert.equal(offence(buildDelayCondonationDocument(delay, "pss25").facts), PSS);
    assert.match(offence(buildDelayCondonationDocument(delay).facts) ?? "", /S\. 138/);

    const request = RESCHEDULING_QUEUE[0];
    assert.equal(offence(buildReschedulingDocument(request, "pss25").facts), PSS);

    const summons = PROCESS_LINE.find((process) => process.type === "summons");
    assert.ok(summons);
    const text = buildProcessDocument(summons, "pss25").paragraphs.join(" ");
    assert.match(text, /Section 25 of the Payment and Settlement Systems Act, 2007/);
    assert.doesNotMatch(text, /section 138/);
  });
});

describe("court screens read a PSS case's debits (Decided tab, sections 4 and 5)", () => {
  it("Take cognizance: mandate and failed debit dates, the bank-informed notice check, the mandate", async () => {
    const cognizance = await import("@/lib/employee/cognizance");
    const matter = cognizance.COGNIZANCE_QUEUE.find((row) => row.id === "c-1825");
    assert.ok(matter);
    const chain = cognizance.chainFor(matter, "2026-12-02", "pss25");
    const first = chain.cheques[0];
    assert.ok(first.informedOn && first.informedOn > first.returnedOn);
    assert.ok(first.returnedOn > first.presentedOn && first.presentedOn > first.chequeDatedOn);
    const terms = cognizance
      .summaryChunksFor(matter, chain, "pss25")
      .flatMap((chunk) => chunk.fields.map((field) => field.term));
    assert.ok(terms.includes("Date of mandate"));
    assert.ok(terms.includes("Date the bank informed the complainant"));
    assert.ok(!terms.includes("Date on cheque"));
    const docs = cognizance
      .cognizanceDocumentsFor(matter, "gujarat", "pss25")
      .map((doc) => doc.title);
    assert.deepEqual(docs.slice(0, 2), ["Debit mandate", "Return memo"]);
    assert.ok(!docs.some((title) => title.startsWith("Cheque")));
    assert.equal(cognizance.debitReturnReason("Funds insufficient"), "Balance insufficient");
    assert.equal(cognizance.debitReturnReason("Payment stopped by drawer"), "Other");
  });

  it("Register case: opens at the mandate, adds bank informed, drops the 3-month check", async () => {
    const { caseSummaryFor } = await import("@/lib/employee/case-review");
    const pss = caseSummaryFor("r-428", "2026-12-02", "pss25");
    const s138 = caseSummaryFor("r-428", "2026-12-02");
    assert.ok(pss && s138);
    assert.equal(pss.steps[0].label, "Date of mandate");
    assert.ok(pss.steps.some((step) => step.id === "informed"));
    assert.ok(!pss.windows.some((window) => window.id === "presentation"));
    assert.equal(pss.windows.find((window) => window.id === "notice")?.from, "informed");
    assert.ok(s138.windows.some((window) => window.id === "presentation"));
  });
});
