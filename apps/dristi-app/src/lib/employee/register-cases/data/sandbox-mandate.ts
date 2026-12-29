/**
 * A PSS Act complaint in the registration queue, in the sandbox: the mandate and the
 * failed debit in place of the cheque. Built from the same demo record as a cheque
 * complaint, so the parties, the notice and the dates still agree with the queue.
 */

import type { CaseTypeCode } from "@/lib/cases/case-type";
import { caseTypeIn } from "@/lib/cases/case-type";
import { browserCourt } from "@/lib/court/browser";
import { courtProfile } from "@/lib/court/profiles";
import { NOTICE_WINDOW_DAYS, type CaseSummary } from "@/lib/employee/case-review";
import { formatCaseDate } from "@/lib/employee/hearing-overview";
import { isoDay, parseIsoDay } from "@/lib/employee/hearings";
import type { RegisterCase } from "@/lib/employee/register-cases";

import {
  TIMELINE_STEP_LABELS,
  type RegistrationFileGroup,
  type RegistrationSummary,
  type RegistrationTimelineStep,
} from "../types";

/** Days the demo's mandate was signed before the debit it failed on was presented. */
const MANDATE_BEFORE_DEBIT_DAYS = 109;
/** Days the demo's bank took to tell the complainant. */
const BANK_INFORMED_AFTER_DAYS = 2;

/** The type the running court files this complaint as: Kerala hears Section 138 alone. */
export function sandboxCaseType(complaint: RegisterCase): CaseTypeCode {
  return caseTypeIn(complaint, courtProfile(browserCourt()).caseTypes);
}

function shift(day: string, days: number): string {
  const date = parseIsoDay(day);
  date.setDate(date.getDate() + days);
  return isoDay(date);
}

function daysBetween(from: string, to: string): number {
  return Math.round((parseIsoDay(to).getTime() - parseIsoDay(from).getTime()) / 86_400_000);
}

/** The PSS Act form's own reason (`DBT-5`) for what a bank would write on a cheque. */
const DEBIT_REASONS: Record<string, string> = {
  "Funds insufficient": "Balance insufficient",
  "Payment stopped by drawer": "Payment stopped",
};

function debitReason(chequeReason: string): string {
  return DEBIT_REASONS[chequeReason] ?? chequeReason;
}

function mandateDates(summary: CaseSummary) {
  const { dishonour } = summary.synopsis;
  return {
    datedOn: shift(dishonour.presentedOn, -MANDATE_BEFORE_DEBIT_DAYS),
    presentedOn: dishonour.presentedOn,
    dishonouredOn: dishonour.returnMemoOn,
    informedOn: shift(dishonour.returnMemoOn, BANK_INFORMED_AFTER_DAYS),
  };
}

export function mandateFor(
  complaint: RegisterCase,
  summary: CaseSummary,
): Pick<RegistrationSummary, "mandate" | "failedDebits"> {
  const serial = complaint.filingNumber.match(/\d+/)?.[0].slice(-4) ?? "0000";
  const { cheque, notice } = summary.synopsis;
  return {
    mandate: {
      type: "NACH",
      umrn: `UTIB700000041234${serial}`,
      agreementNumber: `LN-2025-0${serial}`,
      bank: { bank: cheque.drawerBank, branch: cheque.drawerBranch },
      accountNumber: `0412 0530 0001 ${serial}`,
    },
    failedDebits: [
      {
        amount: summary.cheque.amount,
        returnReason: debitReason(summary.cheque.returnReason),
        demandNotice: {
          mode: notice.mode,
          trackingNumber: notice.tracking,
          replied: notice.replied,
        },
      },
    ],
  };
}

/**
 * The steps before the notice, and the notice counted from the day the bank informed the
 * complainant. The PSS Act has no three-month limit on presentation, so none is stated.
 */
export function mandateTimeline(
  summary: CaseSummary,
  steps: RegistrationTimelineStep[],
): RegistrationTimelineStep[] {
  const dates = mandateDates(summary);
  const step = (key: string, date: string): RegistrationTimelineStep => ({
    key,
    label: TIMELINE_STEP_LABELS[key],
    date,
    qualifier: "",
    warning: false,
  });
  const chequeSteps = new Set(["CHEQUE_DATED", "PRESENTED", "RETURNED"]);
  return [
    step("MANDATE_DATED", dates.datedOn),
    step("DEBIT_PRESENTED", dates.presentedOn),
    step("DEBIT_DISHONOURED", dates.dishonouredOn),
    step("BANK_INFORMED", dates.informedOn),
    ...steps
      .filter((entry) => !chequeSteps.has(entry.key))
      .map((entry) => {
        if (entry.key !== "NOTICE_SENT") return entry;
        const late = daysBetween(dates.informedOn, entry.date) > NOTICE_WINDOW_DAYS;
        return {
          ...entry,
          qualifier: `${late ? "beyond" : "within"} 30 days of the bank informing`,
          warning: late,
        };
      }),
  ];
}

/** The case file's two groups in place of the cheque's, as the e-filing asks for them. */
export function mandateFileGroups(
  complaint: RegisterCase,
  summary: CaseSummary,
  ifsc: string,
): RegistrationFileGroup[] {
  const { mandate, failedDebits = [] } = mandateFor(complaint, summary);
  const dates = mandateDates(summary);
  const group = (id: string, title: string, rows: [string, string][]): RegistrationFileGroup => ({
    id,
    title,
    fields: rows.map(([label, value], index) => ({ id: `${id}-f${index}`, label, value })),
  });
  return [
    group("mandate", "Mandate details", [
      ["Type of mandate", mandate?.type ?? ""],
      ["UMRN", mandate?.umrn ?? ""],
      ["Date of mandate", formatCaseDate(dates.datedOn)],
      ["Loan / agreement number", mandate?.agreementNumber ?? ""],
      ["IFSC code", ifsc],
      ["Bank name", mandate?.bank.bank ?? ""],
      ["Bank branch", mandate?.bank.branch ?? ""],
      ["Bank account number", mandate?.accountNumber ?? ""],
      ["Is the mandate filed?", "Yes"],
    ]),
    ...failedDebits.map((debit, index) =>
      group(`failed-debit-${index + 1}`, `Failed debit ${index + 1}`, [
        ["Amount of the transfer", debit.amount ?? ""],
        ["Date the debit was presented", formatCaseDate(dates.presentedOn)],
        ["Date of dishonour", formatCaseDate(dates.dishonouredOn)],
        ["Date the bank informed the complainant", formatCaseDate(dates.informedOn)],
        ["Reason for return", debit.returnReason ?? ""],
        ["Transaction number", ""],
      ]),
    ),
  ];
}

/** The bundle's cheque papers as a PSS Act file holds them; `null` for one it has none of. */
export function mandateDocumentName(key: string, name: string): string | null {
  if (key === "dishonoured-cheque") return "Debit mandate";
  if (key === "return-memo") return "Return memo";
  return key === "deposit-proof" ? null : name;
}
