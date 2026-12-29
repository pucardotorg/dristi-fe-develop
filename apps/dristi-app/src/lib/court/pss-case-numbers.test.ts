import assert from "node:assert/strict";
import { test } from "node:test";

import { ACCESS_CASES } from "@/lib/access/content";
import { CASES } from "@/lib/cases/fixtures";
import { reschedulableHearings } from "@/lib/employee/bulk-reschedule";
import { COURT_CASES } from "@/lib/employee/cases";
import { COGNIZANCE_QUEUE } from "@/lib/employee/cognizance";
import { courtDocket } from "@/lib/employee/court-docket";
import { CAUSE_LIST } from "@/lib/employee/hearings";
import { REGISTER_QUEUE } from "@/lib/employee/register-cases";
import { registerCsv, registerView } from "@/lib/employee/register-rows";
import { SCHEDULING_QUEUE } from "@/lib/employee/schedule";
import { QUEUE } from "@/lib/employee/scrutiny/fixtures";
import { seedProcesses } from "@/lib/process/sandbox";
import { CASES as TASK_CASES } from "@/lib/tasks/sandbox";
import { LITIGANT_CASES } from "@/lib/vakalatnama/fixtures";

import { caseSearchKey, localizeCaseNumber, localizeCourtText } from "./localize";
import { isPssCaseNumber } from "./pss-case-numbers";

const TODAY = "2026-12-29";

/** Every number the number rules re-write for Punjab & Haryana. */
const REWRITTEN =
  /^(?:KL-\d{6}-\d{4}|(?:CMP|ST)[ /]\d+\/\d{4}|(?:eCC|eCR EN|eCRMA J)\/\d+\/\d{4}|F\/AHM\/\d{4}\/\d+)$/;

test("the sample PSS numbers and the cases agree, both ways", () => {
  const records: object[] = [
    ...ACCESS_CASES,
    ...CASES,
    ...TASK_CASES,
    ...LITIGANT_CASES,
    ...CAUSE_LIST,
    ...COURT_CASES,
    ...SCHEDULING_QUEUE,
    ...reschedulableHearings(TODAY),
    ...COGNIZANCE_QUEUE,
    ...REGISTER_QUEUE,
    ...QUEUE,
    ...seedProcesses(TODAY),
  ];
  let pssNumbers = 0;
  for (const record of records) {
    const pss = "caseType" in record && record.caseType === "pss25";
    for (const value of Object.values(record)) {
      if (typeof value !== "string" || !REWRITTEN.test(value)) continue;
      assert.equal(isPssCaseNumber(value), pss, value);
      if (pss) pssNumbers += 1;
    }
  }
  assert.ok(pssNumbers > 40);
});

test("a PSS case is COMA in Punjab & Haryana, and a cheque case stays NACT", () => {
  assert.equal(localizeCaseNumber("ST/247/2026", "punjab-haryana"), "COMA/247/2026");
  assert.equal(localizeCaseNumber("ST 88/2026", "punjab-haryana"), "COMA/88/2026");
  assert.equal(localizeCaseNumber("KL-001722-2025", "punjab-haryana"), "COMA/1722/2025");
  assert.equal(localizeCaseNumber("F/AHM/2026/00319", "punjab-haryana"), "COMA/319/2026");
  assert.equal(localizeCaseNumber("eCC/1702/2026", "punjab-haryana"), "COMA/1702/2026");
  assert.equal(localizeCaseNumber("ST/241/2026", "punjab-haryana"), "NACT/241/2026");
  const line = localizeCourtText("In ST/247/2026 and ST/241/2026.", "punjab-haryana");
  assert.equal(line, "In COMA/247/2026 and NACT/241/2026.");
  assert.equal(localizeCourtText(line, "punjab-haryana"), line);
});

test("other states number a PSS case as before", () => {
  assert.equal(localizeCaseNumber("ST/247/2026", "gujarat"), "eCC/247/2026");
  assert.equal(localizeCaseNumber("ST/247/2026", "gujarat", "pss25"), "eCC/247/2026");
  assert.equal(localizeCaseNumber("ST/247/2026", "kerala", "pss25"), "ST/247/2026");
});

test("the type a screen passes settles the prefix, and leaves a CNR alone", () => {
  assert.equal(localizeCaseNumber("ST/9/2026", "punjab-haryana", "pss25"), "COMA/9/2026");
  assert.equal(localizeCaseNumber("ST/247/2026", "punjab-haryana", "s138"), "NACT/247/2026");
  assert.equal(
    localizeCaseNumber("KLKM520000232025", "punjab-haryana", "pss25"),
    "HRPK030000232025",
  );
});

test("a COMA or eCRMA J number typed in a search finds the case", () => {
  assert.equal(caseSearchKey("COMA/247/2026"), "247/2026");
  assert.equal(caseSearchKey("eCRMA J/59/2025"), "59/2025");
});

test("a register writes each case's prefix by its type, in the download too", () => {
  const result = registerView(courtDocket(TODAY), "calendar", {})!;
  const csv = registerCsv(result, (value, caseType) =>
    localizeCaseNumber(value, "punjab-haryana", caseType),
  );
  assert.equal(csv.split("\r\n").length - 2, result.rows.length);
  assert.match(csv, /COMA\/\d+[58]\/2026/);
  assert.match(csv, /NACT\/\d+\/2026/);
  assert.doesNotMatch(csv, /\b(?:ST|CMP)\/\d/);
});
