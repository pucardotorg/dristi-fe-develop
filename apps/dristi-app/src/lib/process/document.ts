/**
 * The process as paper: what the document viewer shows and Download writes.
 *
 * **Demo text, not court-approved process.** The templates recite only the row's own
 * particulars — no address, sum or fee — because an invented particular in a facsimile
 * is the kind of detail that gets screenshot and quoted back. Moved here from the old
 * sign-process module with the screen it served.
 */

import { filedAs } from "@/lib/cases/case-type";
import { browserCourt, localizeForDownload, voicedForDownload } from "@/lib/court/browser";
import { courtProfile } from "@/lib/court/profiles";
import { CURRENT_STAFF } from "@/lib/employee/content";

import { formatLongDay, isExecuted } from "./process";
import type { CourtProcess, ProcessChannelId, ProcessTypeId } from "./types";

export type ProcessDocument = {
  court: string;
  caseNumber: string;
  /** "Case no. eCC/1702/2026", as the paper writes it. */
  caseLine: string;
  caseName: string;
  title: string;
  /** Who the instrument commands. Absent for a proclamation, which is published. */
  addressee?: string;
  paragraphs: string[];
  channel: string;
  dated: string;
  signature: string;
};

/* The paper is written in English, the court's language for process in Kerala; the
   screen around it follows the reader's language. */
const TITLE: Record<ProcessTypeId, string> = {
  notice: "Notice",
  custom: "Process",
  summons: "Summons",
  warrant: "Warrant",
  proclamation: "Proclamation",
  attachment: "Attachment",
};

const CHANNEL: Record<ProcessChannelId, string> = {
  rpad: "RPAD",
  "police-rpad": "Police (RPAD)",
  "by-hand": "By hand",
  sms: "SMS",
  "police-icops": "Police (iCOPS)",
};

function parties(process: CourtProcess): { complainant: string; accused: string } {
  const [complainant, accused] = process.caseName.split(" vs. ");
  return { complainant, accused: accused ?? process.recipient };
}

function addresseeFor(process: CourtProcess): string | undefined {
  if (process.type === "proclamation") return undefined;
  if (isExecuted(process)) return `To the Station House Officer, ${process.destination}`;
  return `To ${process.recipient}`;
}

function paragraphsFor(process: CourtProcess): string[] {
  const { complainant, accused } = parties(process);
  const returnable = formatLongDay(process.hearingDate);
  const law =
    process.caseType === "pss25"
      ? "section 25 of the Payment and Settlement Systems Act, 2007"
      : "section 138 of the Negotiable Instruments Act, 1881";
  switch (process.type) {
    case "summons":
      return [
        `Whereas your attendance is necessary to answer a charge under ${law}, on the complaint of ${complainant}, you are required to appear in person before this court on ${returnable} at 11:00 AM.`,
        "If you do not appear on the date fixed, this court may issue a warrant for your arrest.",
      ];
    case "notice":
      if (process.noticeKind === "dca") {
        return [
          `The complainant, ${complainant}, has applied to this court to condone the delay in filing the complaint against you under ${law}.`,
          `You are required to appear before this court on ${returnable} to show cause why the delay should not be condoned.`,
        ];
      }
      return [
        `A complaint under ${law} has been filed against you by ${complainant}. Before taking cognizance of the offence, this court has to give you an opportunity of being heard.`,
        `You are given notice to appear before this court on ${returnable} and to state what you have to say on the complaint.`,
      ];
    case "warrant":
      return [
        `Whereas ${accused}, the accused in this case, has failed to appear before this court although duly served with process, you are directed to arrest the said ${accused} and to produce them before this court on ${returnable}.`,
        "This warrant remains in force until it is executed or until this court cancels it.",
      ];
    case "proclamation":
      return [
        `Whereas a warrant issued by this court for the arrest of ${accused} has been returned unexecuted, and this court has reason to believe that the said ${accused} is absconding,`,
        `a proclamation is published requiring the said ${accused} to appear before this court on ${returnable}.`,
      ];
    case "custom":
      return [
        `In the matter of the complaint of ${complainant} under ${law}, you are directed to do as this court's order requires and to appear before this court on ${returnable}.`,
      ];
    case "attachment":
      return [
        `Whereas a proclamation has been issued requiring ${accused}, the accused in this case, to appear before this court, and the said ${accused} has not appeared,`,
        `you are directed to attach the movable property of the said ${accused} and to report the manner of execution to this court on ${returnable}.`,
      ];
  }
}

/** The paper. `process.caseType` is the type as the running court files it (`filedAs`). */
export function buildProcessDocument(process: CourtProcess): ProcessDocument {
  return {
    court: `Before the ${CURRENT_STAFF.court}`,
    caseNumber: process.caseNumber,
    caseLine: `Case no. ${process.caseNumber}`,
    caseName: process.caseName,
    /* A notice's template is chosen by its kind (`TPL-01`). */
    title:
      process.noticeKind === "section-223"
        ? "Section 223 notice"
        : process.noticeKind === "dca"
          ? "DCA notice"
          : TITLE[process.type],
    addressee: addresseeFor(process),
    paragraphs: paragraphsFor(process),
    channel: `To be served through: ${CHANNEL[process.channel]}.`,
    dated: `Dated this ${formatLongDay(process.issuedOn)}.`,
    signature: process.signedOn
      ? `Signed on ${formatLongDay(process.signedOn)}.`
      : "Pending signature.",
  };
}

/** The paper as plain text, for Download until the backend serves the signed PDF. */
export function processDocumentText(document: ProcessDocument): string {
  return [
    document.court,
    document.caseLine,
    document.caseName,
    "",
    document.title,
    "",
    ...(document.addressee ? [document.addressee, ""] : []),
    ...document.paragraphs.flatMap((paragraph) => [paragraph, ""]),
    document.channel,
    document.dated,
    document.signature,
  ].join("\n");
}

function processDocumentFilename(process: CourtProcess): string {
  return `${process.caseNumber.replace(/[^a-z0-9]+/gi, "-")}-${process.type}-${process.channel}.txt`;
}

function save(filename: string, text: string): void {
  const url = URL.createObjectURL(new Blob([localizeForDownload(text)], { type: "text/plain" }));
  const anchor = window.document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

/**
 * Download the papers: one file for one process, one bundle for several — eleven ticked
 * boxes ask for eleven papers, not eleven saves. Plain text until the backend serves the
 * signed PDF.
 */
export function downloadProcesses(chosen: readonly CourtProcess[]): void {
  if (chosen.length === 0) return;
  const { caseTypes } = courtProfile(browserCourt());
  const rows = chosen.map((process) => filedAs(process, caseTypes));
  if (rows.length === 1) {
    save(
      processDocumentFilename(voicedForDownload(rows[0])),
      processDocumentText(buildProcessDocument(rows[0])),
    );
    return;
  }
  const body = rows
    .map((process) => processDocumentText(buildProcessDocument(process)))
    .join("\n\n———\n\n");
  save(`process-${rows.length}-documents.txt`, body);
}
