import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import { SandboxRegistrationRepository } from "./sandbox";

/* The sandbox reads the running court off its cookie, which a test has none of. */
function inCourt(court: string | null): void {
  if (court) Object.assign(globalThis, { document: { cookie: `dristi-court=${court}` } });
  else Reflect.deleteProperty(globalThis, "document");
}

describe("a PSS Act complaint in the registration queue", () => {
  const repository = new SandboxRegistrationRepository();
  afterEach(() => inCourt(null));

  it("states the mandate and the failed debit, and no cheque", async () => {
    inCourt("gujarat");
    const detail = await repository.getCaseDetail("r-1722");
    assert.equal(detail?.caseType, "pss25");
    assert.deepEqual(detail?.summary.cheques, []);
    assert.equal(detail?.summary.mandate?.type, "NACH");
    assert.equal(detail?.summary.failedDebits?.[0].returnReason, "Payment stopped");
    assert.ok(detail?.summary.failedDebits?.[0].demandNotice.mode);
  });

  it("counts the notice from the bank informing, with no three-month step", async () => {
    inCourt("gujarat");
    const detail = await repository.getCaseDetail("r-1722");
    const steps = detail?.timeline ?? [];
    assert.deepEqual(
      steps.slice(0, 5).map((step) => step.key),
      ["MANDATE_DATED", "DEBIT_PRESENTED", "DEBIT_DISHONOURED", "BANK_INFORMED", "NOTICE_SENT"],
    );
    assert.equal(steps[1].qualifier, "");
    assert.equal(steps[4].qualifier, "within 30 days of the bank informing");
    for (let at = 1; at < 5; at += 1) assert.ok(steps[at - 1].date < steps[at].date);
  });

  it("files the mandate in the case file and drops the cheque's papers", async () => {
    inCourt("gujarat");
    const file = await repository.getCaseFile("r-1722");
    const titles = file?.sections.flatMap((section) => section.groups).map((group) => group.title);
    assert.ok(titles?.includes("Mandate details"));
    assert.ok(titles?.includes("Failed debit 1"));
    const names = file?.bundle.map((doc) => doc.name) ?? [];
    assert.ok(names.includes("Debit mandate") && names.includes("Return memo"));
    assert.ok(!names.some((name) => /cheque|proof of deposit/i.test(name)));
    assert.deepEqual(
      file?.bundle.map((doc) => doc.no),
      names.map((_, index) => index + 1),
    );
  });

  it("names the failed debit, not the cheque, in every particular of the case file", async () => {
    const labels = async (id: string) =>
      (await repository.getCaseFile(id))?.sections
        .flatMap((section) => section.groups)
        .flatMap((group) => [group.title, ...group.fields.map((field) => field.label)]) ?? [];
    inCourt("gujarat");
    const pss = await labels("r-1722");
    assert.ok(pss.includes("Payment against the failed debit"));
    assert.ok(!pss.some((label) => /cheque|drawer|payee/i.test(label)));
    assert.ok((await labels("r-1654")).includes("Payment against the cheque"));
    inCourt("kerala");
    assert.ok((await labels("r-1722")).includes("Payment against the cheque"));
  });

  it("reads as a Section 138 complaint in a court that hears one type", async () => {
    inCourt("kerala");
    const detail = await repository.getCaseDetail("r-1722");
    assert.equal(detail?.caseType, "s138");
    assert.equal(detail?.summary.mandate, undefined);
    assert.equal(detail?.timeline[0].key, "CHEQUE_DATED");
  });
});
