/**
 * No line a Section 25 (PSS Act) case shows on the court side speaks of a cheque or names
 * the cheque law as its offence. The words are the owner's (29 Dec 2026), checked by
 * meaning, so this looks for the whole vocabulary and not for "cheque" alone.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { caseTypeIn, filedAs } from "@/lib/cases/case-type";
import { buildProcessDocument } from "@/lib/process/document";
import type { CourtProcess } from "@/lib/process/types";
import { sampleTemplates } from "@/lib/templates/samples";
import { fitsCaseType, templateNameTaken } from "@/lib/templates/templates";

import { SAMPLE_DEPOSITION_SHORTCUTS } from "./deposition-shortcuts";
import { CAUSE_LIST } from "./hearings";
import { applicationsForListing, buildListingApplicationDocument } from "./listing-applications";
import { createItemBlock } from "./order-composer";
import { composerContextFor } from "./order-context";
import { initialOrderDraft } from "./order-demo";
import { ORDER_TEMPLATES } from "./order-templates";
import { SAMPLE_SHORTCUTS } from "./order-shortcuts";
import { buildScrutinyCase, filingIn } from "./scrutiny/case";
import { QUEUE } from "./scrutiny/fixtures";

/** Section 143A, 145 and 147 apply to a PSS case through Section 25(5), so they stay. */
const CHEQUE_WORDS = /cheque|drawer|drawee|payee|instrument\b|\b138\b|under the NI Act|of NI Act/i;

function clean(text: string, where: string) {
  assert.doesNotMatch(text, CHEQUE_WORDS, `${where}: ${text}`);
}

const BOTH = ["s138", "pss25"] as const;

describe("a Section 25 (PSS Act) case on the court side", () => {
  it("offers its own templates, each with its own words, and none of the cheque ones", () => {
    const own = sampleTemplates().filter(
      (template) => template.place !== "additional-details" && fitsCaseType(template, "pss25"),
    );
    for (const template of own) clean(`${template.name} ${template.text}`, template.id);
    for (const list of [SAMPLE_SHORTCUTS, SAMPLE_DEPOSITION_SHORTCUTS]) {
      assert.equal(
        list.filter((entry) => fitsCaseType(entry, "pss25")).length,
        list.filter((entry) => fitsCaseType(entry, "s138")).length,
      );
    }
  });

  it("lets the two copies share a name, and no two a case can offer together", () => {
    const all = sampleTemplates();
    for (const template of all) {
      assert.equal(
        templateNameTaken(all, template.place, template.name, template.id, template.caseType),
        false,
        template.name,
      );
    }
    assert.equal(templateNameTaken(all, "order", "Cognizance"), true);
  });

  it("leaves the cheque case the words it had", () => {
    const texts = SAMPLE_SHORTCUTS.filter((entry) => fitsCaseType(entry, "s138"));
    assert.ok(texts.some((entry) => /S\. 138 of NI Act/.test(entry.text)));
    assert.ok(!texts.some((entry) => /PSS Act/.test(entry.text)));
  });

  it("names the PSS Act in the order items and in a finished sitting's order", () => {
    for (const hearing of CAUSE_LIST) {
      const pss = { ...hearing, caseType: "pss25" as const };
      const context = composerContextFor(pss);
      for (const template of ORDER_TEMPLATES) {
        clean(createItemBlock(template.id, context).text, template.id);
      }
      for (const block of initialOrderDraft(pss, "completed", "2026-09-07").blocks) {
        clean(block.text, `${hearing.id} ${hearing.purpose}`);
      }
      for (const application of applicationsForListing(hearing.id)) {
        const paper = buildListingApplicationDocument(pss, application);
        clean(JSON.stringify(paper.facts), application.id);
        /* The reason is the filer's own words, so only a real PSS listing's can be read. */
        if (hearing.caseType === "pss25") clean(paper.paragraphs.join(" "), application.id);
      }
    }
  });

  it("names the PSS Act on a summons and on every notice", () => {
    const row = {
      id: "p1",
      caseNumber: "CC/1/2026",
      caseName: "Asha Shah vs. Ravi Patel",
      caseType: "pss25",
      recipient: "Ravi Patel",
      channel: "rpad",
      status: "pending",
      issuedOn: "2026-09-01",
      hearingDate: "2026-09-30",
      stepsBy: "Asha Shah",
    };
    const kinds = [
      { type: "summons" },
      { type: "notice", noticeKind: "dca" },
      { type: "notice", noticeKind: "section-223" },
      { type: "custom" },
    ];
    for (const kind of kinds) {
      /* Only the fields the paper prints; the rest of a process does not reach it. */
      const process = { ...row, ...kind } as unknown as CourtProcess;
      const text = buildProcessDocument(process).paragraphs.join(" ");
      clean(text, kind.type);
      assert.match(text, /section 25 of the Payment and Settlement Systems Act, 2007/);
      const cheque = buildProcessDocument({ ...process, caseType: "s138" }).paragraphs.join(" ");
      assert.match(cheque, /section 138 of the Negotiable Instruments Act, 1881/);
    }
  });

  it("asks and checks a PSS filing about its mandate in Scrutiny", () => {
    for (const filing of QUEUE.filter((entry) => entry.caseType === "pss25")) {
      const read = buildScrutinyCase(filingIn(filing, BOTH));
      for (const check of read.checks) clean(check, filing.no);
      for (const field of read.allFields) {
        clean(field.label, filing.no);
        /* Section 143A is a section of the cheque law, and the PRD names it by that law. */
        clean(
          field.value.replace(/Section 143A of the Negotiable Instruments Act, 1881/g, ""),
          `${filing.no} ${field.label}`,
        );
      }
      assert.ok(!read.fieldById["j-deposit"]);
      assert.equal(
        read.fieldById["j-other"].label,
        "Other §25 complaint pending between the same parties?",
      );
    }
  });

  it("reads as a cheque case in a court that hears Section 138 alone", () => {
    const record = { caseType: "pss25" as const };
    assert.equal(filedAs(record, ["s138"]).caseType, "s138");
    assert.equal(caseTypeIn(record, BOTH), "pss25");
  });
});
