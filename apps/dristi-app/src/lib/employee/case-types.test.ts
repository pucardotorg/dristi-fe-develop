import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { caseTypeOf } from "@/lib/cases/case-type";

import { registerView, cellText } from "./register-rows";
import { courtDocket, docketCaseType } from "./court-docket";
import { causeListAsListed } from "./cause-list-days";
import { reschedulableHearings } from "./bulk-reschedule";
import {
  COURT_CASES,
  EMPTY_COURT_CASE_FILTERS,
  filterCourtCases,
  hasCourtCaseFilters,
} from "./cases";
import { availableColumns, defaultColumns, shownColumns } from "./cause-list-columns";
import { SandboxEmployeeRepository } from "./data/sandbox";
import { CAUSE_LIST } from "./hearings";
import { SAMPLE_PENDING_ORDERS } from "./sample-sitting";

const TODAY = "2026-10-22";
const sandbox = new SandboxEmployeeRepository(() => TODAY);

describe("the case type on the court's lists", () => {
  it("names a listed case the same type on every list that holds it", () => {
    const listed = new Map(CAUSE_LIST.map((h) => [h.caseNumber, caseTypeOf(h)]));
    for (const row of [...COURT_CASES, ...reschedulableHearings(TODAY)]) {
      const type = listed.get(row.caseNumber);
      if (type) assert.equal(caseTypeOf(row), type, row.caseNumber);
    }
    assert.ok([...listed.values()].includes("pss25"));
  });

  it("answers the type behind every pending order, and leaves out an unknown number", async () => {
    const numbers = Object.values(SAMPLE_PENDING_ORDERS).map((order) => order.caseNumber);
    const types = await sandbox.listCaseTypes([...numbers, "ST/0/1999"]);
    for (const number of numbers) assert.ok(types[number], number);
    assert.equal(types["ST/247/2026"], "pss25");
    assert.equal(types["ST/241/2026"], "s138");
    assert.ok(!("ST/0/1999" in types));
  });

  it("filters All cases by type, counting a case that carries none as Section 138", () => {
    const only = (caseType: "pss25" | "s138") =>
      filterCourtCases({ ...EMPTY_COURT_CASE_FILTERS, caseType }, COURT_CASES);
    assert.ok(only("pss25").length > 0);
    assert.ok(only("pss25").every((record) => record.caseType === "pss25"));
    assert.equal(only("pss25").length + only("s138").length, COURT_CASES.length);
    assert.ok(hasCourtCaseFilters({ ...EMPTY_COURT_CASE_FILTERS, caseType: "pss25" }));
  });

  it("offers the cause list's column only where the court hears two types", () => {
    const shown = (court: "kerala" | "gujarat", seat: "magistrate" | "bench-clerk") =>
      shownColumns(defaultColumns(seat, true, court)).map((column) => column.id);
    assert.ok(!availableColumns("magistrate", true, "kerala").includes("caseType"));
    for (const seat of ["magistrate", "bench-clerk"] as const) {
      assert.deepEqual(shown("gujarat", seat).slice(1, 4), ["caseName", "caseType", "caseNumber"]);
    }
  });

  it("names the calendar register's cases, and the same case alike on another day's list", async () => {
    const docket = courtDocket(TODAY);
    const types = await sandbox.listCaseTypes(docket.cases.map((c) => c.filingNumber));
    const typeColumn = (caseTypeLabel?: (filingNumber: string) => string | null) => {
      const result = registerView(docket, "calendar", { caseTypeLabel })!;
      const column = result.columns.find((c) => c.header === "Case type");
      return column ? result.rows.map((row) => cellText(column.cell(row))) : null;
    };
    assert.deepEqual(new Set(typeColumn((n) => types[n])), new Set(["pss25", "s138"]));
    assert.deepEqual(new Set(typeColumn(() => null)), new Set([""]));
    assert.equal(typeColumn(), null);

    const byNumber = new Map(docket.cases.map((c) => [c.caseNumber, types[c.filingNumber]]));
    const listed = causeListAsListed("2026-10-23", TODAY);
    assert.ok(listed.length > 0);
    for (const row of listed) assert.equal(row.caseType, byNumber.get(row.caseNumber));
  });

  it("names the type in every register that lists cases, and in none where the court has one", () => {
    const docket = courtDocket(TODAY);
    const listing = [
      "hearing-book",
      "cmp-apps",
      "disposed",
      "pending",
      "bails",
      "depositions",
      "ctc",
    ];
    for (const id of listing) {
      const named = registerView(docket, id, { caseTypeLabel: docketCaseType })!;
      const column = named.columns.find((c) => c.header === "Case type");
      assert.ok(column, id);
      assert.deepEqual(
        new Set(named.rows.map((row) => cellText(column.cell(row)))),
        new Set(["pss25", "s138"]),
        id,
      );
      assert.ok(!registerView(docket, id)!.columns.some((c) => c.header === "Case type"), id);
    }
  });

  it("carries the case's type with its application numbers, which Punjab & Haryana's prefix needs", () => {
    const { columns, rows } = registerView(courtDocket(TODAY), "cmp-apps")!;
    const valueIn = (header: string, row: unknown) =>
      columns.find((column) => column.header === header)?.cell(row);
    assert.ok(rows.length > 0);
    for (const row of rows) {
      const filing = valueIn("Filing no.", row);
      const application = valueIn("Application no.", row);
      assert.ok(filing?.kind === "id" && application?.kind === "id");
      assert.ok(application.caseType);
      assert.equal(application.caseType, filing.caseType);
    }
  });
});
