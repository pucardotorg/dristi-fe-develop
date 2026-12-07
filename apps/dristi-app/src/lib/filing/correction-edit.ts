/**
 * Resolve a flagged item to the inline editor and the backend edit it maps to.
 *
 * The backend flags fields by a court ref (`CHQ-1[0]`, `JUR-9`) and documents by id. A
 * value edit resolves its flag automatically once it is saved through the normal cases
 * endpoints (the cases app emits `case_field_changed` / `case_document_replaced` and
 * scrutiny records the response), so this only needs to say *which* field, control and
 * save path a ref means. Pure, so it is tested without the backend.
 */

import type { EvidenceType } from "./evidence";
import type { CaseRead } from "./data/cases-api";
import type { CorrectionDefect } from "./data/repository";

export type EditControl = "date" | "amount" | "text";

export type EditTarget =
  | {
      kind: "evidence";
      caseEvidenceId: string;
      key: string;
      control: EditControl;
      /** The value as filed, for the input's starting state. */
      value: string;
      /** The row's whole evidence_info, so a save sends it back with the one key changed. */
      evidenceInfo: Record<string, unknown>;
    }
  | {
      kind: "details";
      section: string;
      key: string;
      control: EditControl;
      value: string;
      /** The whole section, so a save sends it back with the one key changed. */
      data: Record<string, unknown>;
    }
  | { kind: "document"; caseDocumentId: string }
  /** No inline editor — a derived or special field; the advocate keeps it with an explanation. */
  | { kind: "none" };

/** Evidence fields (`scrutiny/ports.py` `_EVIDENCE_FIELDS`) that map to an editable key. */
const EVIDENCE_FIELD: Record<string, { type: EvidenceType; key: string; control: EditControl }> = {
  "CHQ-1": { type: "CHEQUE", key: "cheque_date", control: "date" },
  "CHQ-3": { type: "CHEQUE", key: "amount", control: "amount" },
  "CHQ-8": { type: "RETURN_MEMO", key: "presentation_date", control: "date" },
  "CHQ-9": { type: "RETURN_MEMO", key: "return_date", control: "date" },
  "LDN-2": { type: "LEGAL_DEMAND_NOTICE", key: "dispatch_date", control: "date" },
  "LDN-6": { type: "LEGAL_DEMAND_NOTICE", key: "delivery_date", control: "date" },
};

/** Details fields that map to an editable key (the jurisdiction section's cause-of-action). */
const DETAILS_FIELD: Record<string, { section: string; key: string; control: EditControl }> = {
  "JUR-9": { section: "jurisdiction_limitation", key: "cause_of_action_date", control: "date" },
};

function asString(value: unknown): string {
  if (value === null || value === undefined) return "";
  return typeof value === "string" ? value : String(value);
}

/**
 * The editor for a defect, given the loaded case (or `null` while it loads). Fields that
 * are derived or special (filing date, delay, a notice's return) — and everything in the
 * sandbox, which carries no ref — resolve to `none`, so the screen offers keep-as-filed.
 */
export function editTargetFor(defect: CorrectionDefect, caseRead: CaseRead | null): EditTarget {
  if (defect.kind === "document") {
    return defect.ref ? { kind: "document", caseDocumentId: defect.ref } : { kind: "none" };
  }
  if (!caseRead) return { kind: "none" };

  const match = /^([A-Z]+-\d+)(?:\[(\d+)\])?$/.exec(defect.ref);
  if (!match) return { kind: "none" };
  const fieldId = match[1] ?? "";
  const index = match[2] !== undefined ? Number(match[2]) : null;

  const evidence = EVIDENCE_FIELD[fieldId];
  if (evidence && index !== null) {
    const item = caseRead.evidence.find(
      (e) => e.evidence_type === evidence.type && e.ordinal === index + 1,
    );
    if (item) {
      return {
        kind: "evidence",
        caseEvidenceId: item.case_evidence_id,
        key: evidence.key,
        control: evidence.control,
        value: asString(item.evidence_info[evidence.key]),
        evidenceInfo: item.evidence_info,
      };
    }
  }

  const details = DETAILS_FIELD[fieldId];
  if (details) {
    const data = (caseRead.details[details.section] ?? {}) as Record<string, unknown>;
    return {
      kind: "details",
      section: details.section,
      key: details.key,
      control: details.control,
      value: asString(data[details.key]),
      data,
    };
  }

  return { kind: "none" };
}

/** Coerce an input string to what the evidence/details key expects (a number for amounts). */
export function editValue(control: EditControl, raw: string): unknown {
  if (control === "amount") {
    const n = Number(raw);
    return Number.isFinite(n) ? n : raw;
  }
  return raw;
}
