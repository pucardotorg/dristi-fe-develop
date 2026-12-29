/**
 * The registration queue against the DRISTI backend. Engineering owns this.
 *
 *   listQueue         GET  /registration/cases/
 *   getCaseDetail     GET  /registration/cases/{case_id}/
 *   startRegistration POST /registration/cases/{case_id}/start/
 *   register          POST /registration/cases/{case_id}/register/
 *   sendBack          POST /registration/cases/{case_id}/send-back/
 *
 * Response shapes: `RegistrationRowSerializer` (list) and `RegistrationDetailSerializer`
 * (detail) in `dristi-be/src/apps/scrutiny/serializers.py`. The timeline step keys are
 * from `get_registration_timeline` in `dristi-be/src/apps/scrutiny/case_selectors.py`.
 */

import { api, isApiError, type ApiClient } from "@/lib/api";
import type { RegisterCase } from "@/lib/employee/register-cases";
import { isContactListRef } from "@/lib/employee/contact-fields";
import { printedValue } from "@/lib/employee/filed-value";
import { formatRupees } from "@/lib/employee/register-rows";
import { htmlToText } from "@/lib/rich-text/plain";

import {
  TIMELINE_STEP_LABELS,
  type RegistrationCaseFile,
  type RegistrationCourtroom,
  type RegistrationDetail,
  type RegistrationAccused,
  type RegistrationNotice,
  type RegistrationParty,
  type RegistrationPerson,
  type RegistrationRound,
  type RegistrationScrutiny,
  type RegistrationSummary,
  type RegistrationTimelineStep,
  type RegisterOptions,
} from "../types";
import type { RegistrationRepository } from "./repository";
import type { CourtCounsel } from "@/lib/employee/hearings";

const text = (value: unknown): string => (typeof value === "string" ? value : "");
const num = (value: unknown): number => (typeof value === "number" ? value : 0);

function toPerson(value: unknown): RegistrationPerson | null {
  if (typeof value !== "object" || value === null) return null;
  const obj = value as Record<string, unknown>;
  const id = text(obj.id);
  const name = text(obj.name);
  if (!id && !name) return null;
  return { id, name };
}

function toCourtroom(value: unknown): RegistrationCourtroom | null {
  if (typeof value !== "object" || value === null) return null;
  const obj = value as Record<string, unknown>;
  const id = text(obj.id);
  if (!id) return null;
  return { id, name: text(obj.name) };
}

/** "A v. B" → complainant and accused; a string that lacks " v. " keeps the whole as complainant. */
function splitParties(caseName: string): { complainant: string; accused: string } {
  const at = caseName.indexOf(" v. ");
  if (at === -1) return { complainant: caseName, accused: "" };
  return { complainant: caseName.slice(0, at), accused: caseName.slice(at + 4) };
}

type RowBody = {
  case_id?: unknown;
  filing_number?: unknown;
  case_name?: unknown;
  advocates?: unknown;
  days_since_submitted?: unknown;
};

function toQueueRow(row: RowBody): RegisterCase {
  const caseName = text(row.case_name);
  const advocates: CourtCounsel[] = Array.isArray(row.advocates)
    ? (row.advocates as unknown[])
        .map((a) => ({
          name: text(typeof a === "string" ? a : (a as Record<string, unknown>)?.name),
          side: "complainant" as const satisfies CourtCounsel["side"],
        }))
        .filter((a) => Boolean(a.name))
    : [];

  return {
    id: text(row.case_id),
    filingNumber: text(row.filing_number),
    parties: splitParties(caseName),
    counsel: advocates,
    daysSinceSubmitted: num(row.days_since_submitted),
  };
}

type ListBody = { results?: unknown };

type RoundBody = {
  id?: unknown;
  stage?: unknown;
  number?: unknown;
  started_by?: unknown;
  decision?: unknown;
  decided_by?: unknown;
  decided_at?: unknown;
  item_count?: unknown;
};

function toRound(body: RoundBody): RegistrationRound {
  return {
    id: text(body.id),
    stage: text(body.stage),
    number: num(body.number),
    startedBy: toPerson(body.started_by),
    decision: body.decision !== null && body.decision !== undefined ? text(body.decision) : null,
    decidedBy: toPerson(body.decided_by),
    decidedAt: typeof body.decided_at === "string" ? body.decided_at : null,
    itemCount: num(body.item_count),
  };
}

type ScrutinyBody = {
  cleared_by?: unknown;
  round_count?: unknown;
  days_taken?: unknown;
  rounds?: unknown;
};

function toScrutiny(body: ScrutinyBody): RegistrationScrutiny {
  const rounds = Array.isArray(body.rounds) ? (body.rounds as RoundBody[]).map(toRound) : [];
  return {
    clearedBy: toPerson(body.cleared_by),
    roundCount: num(body.round_count),
    daysTaken: num(body.days_taken),
    rounds,
  };
}

type TimelineBody = {
  step?: unknown;
  date?: unknown;
  cheque_index?: unknown;
  notice_index?: unknown;
  qualifier?: unknown;
  warning?: unknown;
};

function toTimelineStep(body: TimelineBody): RegistrationTimelineStep {
  const key = text(body.step);
  return {
    key,
    label: TIMELINE_STEP_LABELS[key] ?? key,
    date: typeof body.date === "string" ? body.date : "",
    ...(typeof body.cheque_index === "number" ? { chequeIndex: body.cheque_index } : {}),
    ...(typeof body.notice_index === "number" ? { noticeIndex: body.notice_index } : {}),
    qualifier: typeof body.qualifier === "string" ? body.qualifier : "",
    warning: body.warning === true,
  };
}

type SummaryBody = Record<string, unknown>;

function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

const maybeText = (value: unknown): string | null => (typeof value === "string" ? value : null);
const maybeBool = (value: unknown): boolean | null => (typeof value === "boolean" ? value : null);

function toParty(value: unknown): RegistrationParty {
  const party = record(value);
  return { type: text(party.type), name: maybeText(party.name) };
}

/** Every complainant and accused, or `undefined` from a backend that sends one line. */
function toPartyList(value: unknown): RegistrationSummary["partyList"] {
  const parties = record(value);
  if (!Array.isArray(parties.complainants) || !Array.isArray(parties.accused)) return undefined;
  return {
    complainants: parties.complainants.map(toParty),
    accused: parties.accused.map((accused): RegistrationAccused => {
      const persons = record(accused).persons_responsible;
      return {
        ...toParty(accused),
        personsResponsible: Array.isArray(persons)
          ? persons.map((person) => ({
              name: maybeText(record(person).name),
              designation: maybeText(record(person).designation),
            }))
          : [],
      };
    }),
  };
}

function toNotice(value: unknown): RegistrationNotice {
  const notice = record(value);
  return {
    dispatchedOn: maybeText(notice.dispatched_on),
    mode: maybeText(notice.mode),
    modeLabel: maybeText(notice.mode_label),
    trackingNumber: maybeText(notice.tracking_number),
    delivered: maybeBool(notice.delivered),
    deliveredOn: maybeText(notice.delivered_on),
    replied: maybeBool(notice.replied),
    returnedOn: maybeText(notice.returned_on),
    nonDeliveryReason: maybeText(notice.non_delivery_reason),
    nonDeliveryReasonLabel: maybeText(notice.non_delivery_reason_label),
  };
}

function toSummary(body: SummaryBody): RegistrationSummary {
  const cheques = Array.isArray(body.cheques) ? body.cheques : [];
  const cause =
    typeof body.cause_of_action === "object" && body.cause_of_action !== null
      ? (body.cause_of_action as Record<string, unknown>)
      : {};
  const causeJur =
    typeof cause.jurisdiction === "object" && cause.jurisdiction !== null
      ? (cause.jurisdiction as Record<string, unknown>)
      : {};
  const prayer =
    typeof body.prayer === "object" && body.prayer !== null
      ? (body.prayer as Record<string, unknown>)
      : {};

  const partyList = toPartyList(body.parties);
  return {
    parties:
      typeof body.parties === "object" && body.parties !== null
        ? (body.parties as Record<string, unknown>)
        : {},
    ...(partyList ? { partyList } : {}),
    ...(Array.isArray(body.demand_notices)
      ? { demandNotices: body.demand_notices.map(toNotice) }
      : {}),
    cheques: cheques.map((c: unknown) => {
      const cheque = typeof c === "object" && c !== null ? (c as Record<string, unknown>) : {};
      const drawnOn =
        typeof cheque.drawn_on === "object" && cheque.drawn_on !== null
          ? (cheque.drawn_on as Record<string, unknown>)
          : {};
      const dishonour =
        typeof cheque.dishonour === "object" && cheque.dishonour !== null
          ? (cheque.dishonour as Record<string, unknown>)
          : {};
      const notice =
        typeof cheque.demand_notice === "object" && cheque.demand_notice !== null
          ? (cheque.demand_notice as Record<string, unknown>)
          : {};
      return {
        amount: typeof cheque.amount === "number" ? formatRupees(cheque.amount) : null,
        number: typeof cheque.number === "string" ? cheque.number : null,
        chequeDate: maybeText(cheque.cheque_date),
        drawnOn: {
          bank: typeof drawnOn.bank === "string" ? drawnOn.bank : null,
          branch: typeof drawnOn.branch === "string" ? drawnOn.branch : null,
          accountNumber: maybeText(drawnOn.account_number),
        },
        dishonour: {
          presentedOn: typeof dishonour.presented_on === "string" ? dishonour.presented_on : null,
          returnReason:
            typeof dishonour.return_reason === "string" ? dishonour.return_reason : null,
          returnReasonLabel: maybeText(dishonour.return_reason_label),
          returnedOn: maybeText(dishonour.returned_on),
        },
        demandNotice: {
          mode: typeof notice.mode === "string" ? notice.mode : null,
          trackingNumber:
            typeof notice.tracking_number === "string" ? notice.tracking_number : null,
          replied: notice.replied ?? null,
        },
      };
    }),
    causeOfAction: {
      aroseOn: maybeText(cause.arose_on),
      jurisdiction: {
        bankBranch: typeof causeJur.bank_branch === "string" ? causeJur.bank_branch : null,
        policeStation: typeof causeJur.police_station === "string" ? causeJur.police_station : null,
        branchOf: maybeText(causeJur.branch_of),
      },
      otherComplaintsPending: cause.other_complaints_pending ?? null,
      ...(Array.isArray(cause.other_complaints)
        ? {
            otherComplaints: cause.other_complaints.map((complaint) => ({
              court: maybeText(record(complaint).court),
              caseNumber: maybeText(record(complaint).case_number),
            })),
          }
        : {}),
    },
    prayer: {
      /* The backend keeps the prayer as rich text; the summary shows it as prose. */
      finalRelief: typeof prayer.final_relief === "string" ? htmlToText(prayer.final_relief) : null,
      interimRelief:
        typeof prayer.interim_relief === "string" ? htmlToText(prayer.interim_relief) : null,
    },
  };
}

type CaseBlock = {
  id?: unknown;
  filing_number?: unknown;
  parties?: unknown;
  submitted_at?: unknown;
  advocates?: unknown;
};

type DetailBody = {
  case?: CaseBlock | null;
  summary?: unknown;
  scrutiny?: ScrutinyBody | null;
  timeline?: unknown;
  courtroom?: unknown;
  courtrooms?: unknown;
  registration_type?: unknown;
  registration_types?: unknown;
  allowed_actions?: unknown;
  workflow_version?: unknown;
};

function toDetail(body: DetailBody): RegistrationDetail {
  const caseBlock = body.case ?? {};
  const advocates = Array.isArray(caseBlock.advocates)
    ? (caseBlock.advocates as unknown[])
        .map((a) => ({
          name: text(typeof a === "string" ? a : (a as Record<string, unknown>)?.name),
          side: "complainant" as const,
        }))
        .filter((a) => a.name)
    : ([] as CourtCounsel[]);

  const courtrooms = Array.isArray(body.courtrooms)
    ? (body.courtrooms as unknown[])
        .map(toCourtroom)
        .filter((cr): cr is RegistrationCourtroom => cr !== null)
    : [];

  const registrationTypes = Array.isArray(body.registration_types)
    ? (body.registration_types as unknown[])
        .map((rt) =>
          typeof rt === "object" && rt !== null
            ? text((rt as Record<string, unknown>).code)
            : text(rt),
        )
        .filter(Boolean)
    : [];

  const allowedActions = Array.isArray(body.allowed_actions)
    ? (body.allowed_actions as unknown[]).map(text).filter(Boolean)
    : [];

  const timeline = Array.isArray(body.timeline)
    ? (body.timeline as TimelineBody[]).map(toTimelineStep)
    : [];

  return {
    caseId: text(caseBlock.id),
    filingNumber: text(caseBlock.filing_number),
    parties: text(caseBlock.parties),
    submittedAt: text(caseBlock.submitted_at),
    advocates,
    summary: toSummary(
      typeof body.summary === "object" && body.summary !== null
        ? (body.summary as SummaryBody)
        : {},
    ),
    scrutiny: toScrutiny(
      typeof body.scrutiny === "object" && body.scrutiny !== null
        ? (body.scrutiny as ScrutinyBody)
        : {},
    ),
    timeline,
    courtroom: toCourtroom(body.courtroom),
    courtrooms,
    registrationType: text(body.registration_type),
    registrationTypes,
    allowedActions,
    workflowVersion: typeof body.workflow_version === "number" ? body.workflow_version : null,
  };
}

/**
 * Flatten a backend field value to plain text — handles HTML, objects, arrays. A list of
 * contacts, or of addresses, reads one entry per line, as the complaint prints it.
 */
function fieldText(value: unknown, ref = ""): string {
  // A date or an amount reads as the complaint prints it.
  const printed = printedValue(ref, value);
  if (printed !== null) return printed;
  if (Array.isArray(value)) {
    const stacked =
      isContactListRef(ref) || value.some((item) => typeof item === "object" && item !== null);
    return value
      .map((item) => fieldText(item))
      .filter(Boolean)
      .join(stacked ? "\n" : ", ");
  }
  if (value === null || value === undefined) return "";
  if (typeof value === "string") {
    return /<[^>]+>/.test(value) ? htmlToText(value) : value;
  }
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return String(value);
  if (typeof value === "object") {
    return Object.values(value as Record<string, unknown>)
      .filter((v): v is string | number => typeof v === "string" || typeof v === "number")
      .map(String)
      .filter((v) => v.trim() !== "")
      .join(", ");
  }
  return "";
}

type ScrutinyFieldBody = {
  source_document_id?: unknown;
  ref?: unknown;
  label?: unknown;
  value?: unknown;
};
type ScrutinyGroupBody = { title?: unknown; fields?: unknown };
type ScrutinySectionBody = { id?: unknown; title?: unknown; groups?: unknown };
type ScrutinyDocBody = {
  document_id?: unknown;
  name?: unknown;
  no?: unknown;
  kind?: unknown;
  page?: unknown;
};
type ScrutinyDetailBody = { sections?: unknown; bundle?: unknown };

export class HttpRegistrationRepository implements RegistrationRepository {
  constructor(private readonly client: ApiClient = api) {}

  async listQueue(): Promise<RegisterCase[]> {
    const body = await this.client.get<ListBody>("registration/cases");
    const results = Array.isArray(body.results) ? (body.results as RowBody[]) : [];
    return results.map(toQueueRow);
  }

  async getCaseDetail(caseId: string): Promise<RegistrationDetail | null> {
    try {
      const body = await this.client.get<DetailBody>(
        `registration/cases/${encodeURIComponent(caseId)}`,
      );
      return toDetail(body);
    } catch (error) {
      if (isApiError(error) && error.kind === "http" && error.status === 404) return null;
      throw error;
    }
  }

  async startRegistration(caseId: string): Promise<void> {
    await this.client.post(`registration/cases/${encodeURIComponent(caseId)}/start`);
  }

  async register(caseId: string, options: RegisterOptions): Promise<void> {
    await this.client.post(`registration/cases/${encodeURIComponent(caseId)}/register`, {
      courtroom_id: options.courtroomId,
      registration_type: options.registrationType || undefined,
    });
  }

  async sendBack(caseId: string, comment: string): Promise<void> {
    await this.client.post(`registration/cases/${encodeURIComponent(caseId)}/send-back`, {
      comment,
    });
  }

  async getCaseFile(caseId: string): Promise<RegistrationCaseFile | null> {
    try {
      const body = await this.client.get<ScrutinyDetailBody>(
        `scrutiny/cases/${encodeURIComponent(caseId)}`,
      );

      const sections = Array.isArray(body.sections)
        ? (body.sections as ScrutinySectionBody[]).map((section, si) => ({
            id: text(section.id) || `section-${si}`,
            title: text(section.title),
            groups: Array.isArray(section.groups)
              ? (section.groups as ScrutinyGroupBody[]).map((group, gi) => ({
                  id: `${text(section.id) || si}-group-${gi}`,
                  title: text(group.title),
                  fields: Array.isArray(group.fields)
                    ? (group.fields as ScrutinyFieldBody[]).map((field, fi) => ({
                        id: text(field.ref) || `${si}-${gi}-${fi}`,
                        label: text(field.label),
                        value: fieldText(field.value, text(field.ref)),
                        ...(text(field.source_document_id)
                          ? { sourceDocumentId: text(field.source_document_id) }
                          : {}),
                      }))
                    : [],
                }))
              : [],
          }))
        : [];

      const bundle = Array.isArray(body.bundle)
        ? (body.bundle as ScrutinyDocBody[]).map((doc) => ({
            id: text(doc.document_id),
            name: text(doc.name),
            no: num(doc.no),
            ...(text(doc.kind) === "GENERATED" ? { generated: true } : {}),
            ...(num(doc.page) > 0 ? { page: num(doc.page) } : {}),
          }))
        : [];

      return { sections, bundle };
    } catch (error) {
      if (isApiError(error) && error.kind === "http" && error.status === 404) return null;
      throw error;
    }
  }

  async getComplaintPdf(caseId: string): Promise<Blob> {
    const pdf = await this.client.get<Blob>(`cases/${encodeURIComponent(caseId)}/complaint-pdf`, {
      responseType: "blob",
      headers: { accept: "application/pdf, application/json" },
    });
    if (!(pdf instanceof Blob)) throw new Error("The server did not return the complaint PDF.");
    return pdf;
  }

  async openDocument(caseId: string, caseDocumentId: string): Promise<Blob> {
    const file = await this.client.get<Blob>(
      `cases/${encodeURIComponent(caseId)}/case-documents/${encodeURIComponent(caseDocumentId)}/stream`,
      { responseType: "blob" },
    );
    if (!(file instanceof Blob)) throw new Error("The server did not return the document file.");
    return file;
  }
}
