/**
 * The registration queue without a backend — for `npm run dev:sandbox` and design review.
 * Design owns this file.
 *
 * Answers from the REGISTER_QUEUE fixture in `../../register-cases.ts`. The queue rows map
 * directly; the case detail builds a `RegistrationDetail` from the derived `caseSummaryFor`
 * fixture, so the Summary tab reads the same coherent §138 chain in the sandbox as the
 * backend produces in API mode.
 *
 * Data does **not** survive a reload — the queue reloads from the fixture on every page
 * visit. The write methods (startRegistration, register, sendBack) are no-ops: the queue
 * is a fixed fixture and registration is not performed in the sandbox.
 */

import {
  caseBundleFor,
  FACT_TERMS,
  PAYMENT_AGAINST_DEBIT,
  caseFileGroups,
  caseSummaryFor,
  caseReviewFor,
  type CaseSummary,
  type CaseSummaryStep,
  type CaseSummaryWindow,
} from "@/lib/employee/case-review";
import { PSS_CASE_TYPE } from "@/lib/filing/options";
import { isoDay } from "@/lib/employee/hearings";
import { REGISTER_QUEUE, registerCaseById, type RegisterCase } from "@/lib/employee/register-cases";

import {
  TIMELINE_STEP_LABELS,
  type RegistrationCaseFile,
  type RegistrationCourtroom,
  type RegistrationDetail,
  type RegistrationFileField,
  type RegistrationFileGroup,
  type RegistrationScrutiny,
  type RegistrationSummary,
  type RegistrationTimelineStep,
  type RegisterOptions,
} from "../types";
import type { RegistrationRepository } from "./repository";
import {
  mandateDocumentName,
  mandateFileGroups,
  mandateFor,
  mandateTimeline,
  sandboxCaseType,
} from "./sandbox-mandate";

const SANDBOX_COURTROOMS: RegistrationCourtroom[] = [
  { id: "cr-1", name: "Courtroom 1" },
  { id: "cr-2", name: "Courtroom 2" },
];

/** The fixture's step ids, in the keys `get_registration_timeline` emits. */
const STEP_KEYS: Record<CaseSummaryStep["id"], string> = {
  dated: "CHEQUE_DATED",
  presented: "PRESENTED",
  returned: "RETURNED",
  "notice-sent": "NOTICE_SENT",
  "notice-served": "NOTICE_SERVED",
  accrued: "CAUSE_OF_ACTION",
  filed: "COMPLAINT_FILED",
};

/** The statutory qualifier a window reads under its closing step, as the backend writes it. */
function windowQualifier(window: CaseSummaryWindow): { qualifier: string; warning: boolean } {
  const countedFrom =
    window.id === "presentation"
      ? "the cheque date"
      : window.id === "notice"
        ? "the return"
        : "the cause of action";
  const limit = `${window.limitLabel} of ${countedFrom}`;
  switch (window.status) {
    case "within":
      return { qualifier: `within ${limit}`, warning: false };
    case "outside":
    case "condonation-sought":
      return { qualifier: `beyond ${limit}`, warning: true };
    case "early":
      return { qualifier: "before the cause of action arose", warning: true };
  }
}

function toRegistrationSummary(summary: CaseSummary): RegistrationSummary {
  const { synopsis, cheque } = summary;
  return {
    parties: { complainant: summary.complainant.name, accused: summary.accused.name },
    cheques: [
      {
        amount: cheque.amount,
        number: cheque.number,
        drawnOn: { bank: synopsis.cheque.drawerBank, branch: synopsis.cheque.drawerBranch },
        dishonour: {
          presentedOn: synopsis.dishonour.presentedOn,
          returnReason: cheque.returnReason,
        },
        demandNotice: {
          mode: synopsis.notice.mode,
          trackingNumber: synopsis.notice.tracking,
          replied: synopsis.notice.replied,
        },
      },
    ],
    causeOfAction: {
      jurisdiction: { bankBranch: synopsis.causeOfAction.jurisdiction, policeStation: null },
      otherComplaintsPending: synopsis.causeOfAction.otherPending,
    },
    prayer: {
      finalRelief: synopsis.prayer.compensation,
      interimRelief: synopsis.prayer.interim,
    },
  };
}

function toTimeline(summary: CaseSummary): RegistrationTimelineStep[] {
  const limits = new Map(summary.windows.map((window) => [window.to, window]));
  const steps = summary.steps.map((step): RegistrationTimelineStep => {
    const key = STEP_KEYS[step.id];
    const window = limits.get(step.id);
    const qualifier = window ? windowQualifier(window) : { qualifier: "", warning: false };
    return { key, label: TIMELINE_STEP_LABELS[key] ?? key, date: step.on, ...qualifier };
  });
  const { scrutiny } = summary;
  if (scrutiny) {
    steps.push({
      key: "SCRUTINY",
      label: TIMELINE_STEP_LABELS.SCRUTINY,
      date: scrutiny.takenUpOn,
      qualifier: "",
      warning: false,
    });
    steps.push({
      key: "WAITING",
      label: TIMELINE_STEP_LABELS.WAITING,
      date: scrutiny.clearedOn,
      qualifier:
        scrutiny.daysWaiting === 0
          ? "cleared by scrutiny today"
          : `${scrutiny.daysWaiting} days since scrutiny cleared it`,
      warning: false,
    });
  }
  return steps;
}

function toScrutiny(summary: CaseSummary): RegistrationScrutiny {
  const scrutiny = summary.scrutiny;
  if (!scrutiny) {
    return { clearedBy: null, roundCount: 0, daysTaken: 0, rounds: [] };
  }
  return {
    clearedBy: { id: "sandbox-officer", name: "Registry officer" },
    roundCount: scrutiny.rounds,
    daysTaken: scrutiny.days,
    rounds: scrutiny.returns.map((sendBack) => ({
      id: `round-${sendBack.round}`,
      stage: "SCRUTINY",
      number: sendBack.round,
      startedBy: null,
      decision: "SEND_BACK",
      decidedBy: null,
      decidedAt: sendBack.sentBackOn,
      itemCount: 1,
    })),
  };
}

function toDetail(complaint: RegisterCase): RegistrationDetail {
  const caseName = `${complaint.parties.complainant} v. ${complaint.parties.accused}`;
  const summary = caseSummaryFor(complaint.id, isoDay(new Date()));
  const caseType = sandboxCaseType(complaint);
  const pss = caseType === PSS_CASE_TYPE.code;
  return {
    caseId: complaint.id,
    caseType,
    filingNumber: complaint.filingNumber,
    parties: caseName,
    submittedAt: "",
    advocates: complaint.counsel,
    summary: summary
      ? {
          ...toRegistrationSummary(summary),
          ...(pss ? { cheques: [], ...mandateFor(complaint, summary) } : {}),
        }
      : {
          parties: {
            complainant: complaint.parties.complainant,
            accused: complaint.parties.accused,
          },
          cheques: [],
          causeOfAction: {
            jurisdiction: { bankBranch: null, policeStation: null },
            otherComplaintsPending: null,
          },
          prayer: { finalRelief: null, interimRelief: null },
        },
    scrutiny: summary
      ? toScrutiny(summary)
      : { clearedBy: null, roundCount: 0, daysTaken: 0, rounds: [] },
    timeline: !summary
      ? []
      : pss
        ? mandateTimeline(summary, toTimeline(summary))
        : toTimeline(summary),
    courtroom: null,
    courtrooms: SANDBOX_COURTROOMS,
    registrationType: "SUMMARY",
    registrationTypes: ["SUMMARY"],
    allowedActions: ["register", "send_back"],
    workflowVersion: 1,
  };
}

/** A sample file this app serves, standing in for the case's own. */
async function demoFile(path: string): Promise<Blob> {
  const response = await fetch(path);
  if (!response.ok) throw new Error("The document could not be loaded.");
  return response.blob();
}

export class SandboxRegistrationRepository implements RegistrationRepository {
  async listQueue(): Promise<RegisterCase[]> {
    return REGISTER_QUEUE;
  }

  async getCaseDetail(caseId: string): Promise<RegistrationDetail | null> {
    const complaint = registerCaseById(caseId);
    if (!complaint) return null;
    return toDetail(complaint);
  }

  async startRegistration(_caseId: string): Promise<void> {
    // No-op in sandbox.
  }

  async register(_caseId: string, _options: RegisterOptions): Promise<void> {
    // Registration is not performed in the sandbox — the queue is a fixed fixture.
  }

  async sendBack(_caseId: string, comment: string): Promise<void> {
    if (!comment.trim()) throw new Error("A reason is required.");
    // Send-back is not performed in the sandbox.
  }

  async getCaseFile(caseId: string): Promise<RegistrationCaseFile | null> {
    const review = caseReviewFor(caseId, isoDay(new Date()));
    if (!review) return null;
    const complaint = registerCaseById(caseId);
    const summary = caseSummaryFor(caseId, isoDay(new Date()));
    const pss = complaint && summary && sandboxCaseType(complaint) === PSS_CASE_TYPE.code;

    const sections = review.sections.map((section) => ({
      id: section.id,
      title: section.title,
      groups: section.groups.flatMap((group): RegistrationFileGroup | RegistrationFileGroup[] => {
        if (pss && group.id === "cheque") {
          const facts = group.records?.[0]?.facts ?? [];
          const ifsc = facts.find((fact) => fact.term === FACT_TERMS.payerIfsc)?.value ?? "";
          return mandateFileGroups(complaint, summary, ifsc);
        }
        const fields: RegistrationFileField[] = [
          ...(group.facts?.map((fact, i): RegistrationFileField => ({
            id: `${group.id}-f${i}`,
            label:
              pss && fact.term === FACT_TERMS.paymentAgainstCheque
                ? PAYMENT_AGAINST_DEBIT
                : fact.term,
            value: fact.value ?? "",
          })) ?? []),
          ...(group.records?.flatMap((record, ri) =>
            record.facts.map((fact, fi): RegistrationFileField => ({
              id: `${group.id}-r${ri}-f${fi}`,
              label: `${record.heading} · ${fact.term}`,
              value: fact.value ?? "",
            })),
          ) ?? []),
        ];
        // For groups that only have records (advocates, witnesses), rebuild with
        // caseFileGroups so facts from records are included in order.
        if (!group.facts && !group.records) {
          const ordered = caseFileGroups(review).find((g) => g.id === group.id);
          if (ordered?.facts) {
            return {
              id: group.id,
              title: group.title,
              fields: ordered.facts.map((fact, i) => ({
                id: `${group.id}-of${i}`,
                label: fact.term,
                value: fact.value ?? "",
              })),
            };
          }
        }
        return { id: group.id, title: group.title, fields };
      }),
    }));

    const bundle = caseBundleFor(review)
      .docs.flatMap((doc) => {
        const name = pss ? mandateDocumentName(doc.key, doc.title) : doc.title;
        return name === null ? [] : [{ id: doc.key, name }];
      })
      .map((doc, index) => ({ ...doc, no: index + 1 }));

    return { sections, bundle };
  }

  async openDocument(caseId: string, caseDocumentId: string): Promise<Blob> {
    const review = caseReviewFor(caseId, isoDay(new Date()));
    const doc = review && caseBundleFor(review).docs.find((item) => item.key === caseDocumentId);
    if (!doc) throw new Error("Case document not found.");
    const complaint = registerCaseById(caseId);
    if (doc.kind === "cheque" && complaint && sandboxCaseType(complaint) === PSS_CASE_TYPE.code) {
      return demoFile("/employee/bundle/mandate.svg");
    }
    if (doc.kind === "cheque") return demoFile("/employee/bundle/cheque.jpg");
    if (doc.kind === "memo") return demoFile("/employee/bundle/memo.jpg");
    if (doc.kind === "id") return demoFile("/employee/bundle/aadhaar.jpg");
    if (/notice/i.test(doc.title)) return demoFile("/employee/bundle/notice.jpg");
    return demoFile("/case-file/01-complaint.pdf");
  }

  async getComplaintPdf(caseId: string): Promise<Blob> {
    if (!registerCaseById(caseId)) throw new Error("Case not found.");
    return demoFile("/case-file/01-complaint.pdf");
  }
}
