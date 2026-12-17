/**
 * Data contract for the registration queue.
 *
 * Shared by both teams and only grows: add methods, never rename or remove one that
 * `http.ts` already implements. The sandbox (`sandbox.ts`) answers from the demo
 * fixtures; engineering's `http.ts` answers from the backend.
 * `index.ts` picks one by `NEXT_PUBLIC_DATA_SOURCE`.
 *
 * Endpoints (spec §7.4):
 *   listQueue        GET  /registration/cases/
 *   getCaseDetail    GET  /registration/cases/{case_id}/
 *   startRegistration POST /registration/cases/{case_id}/start/
 *   register         POST /registration/cases/{case_id}/register/
 *   sendBack         POST /registration/cases/{case_id}/send-back/
 */

import type { RegisterCase } from "@/lib/employee/register-cases";

import type { RegistrationCaseFile, RegistrationDetail, RegisterOptions } from "../types";

export interface RegistrationRepository {
  /**
   * The complaints cleared by scrutiny and waiting to be registered, as `RegisterCase`
   * rows the queue screen can sort, filter and paginate. Ordered longest-wait-first by
   * the backend.
   */
  listQueue(): Promise<RegisterCase[]>;

  /**
   * One complaint's full detail for the registration screen, or `null` when no case has
   * that id (`GET /registration/{case_id}/`).
   */
  getCaseDetail(caseId: string): Promise<RegistrationDetail | null>;

  /**
   * Claim the open registration round (`POST /registration/{case_id}/start/`). Idempotent —
   * calling it again when already claimed changes nothing. Call once before the first action.
   */
  startRegistration(caseId: string): Promise<void>;

  /**
   * Register the complaint (`POST /registration/{case_id}/register/`). Puts it on the
   * court register and assigns a case number.
   */
  register(caseId: string, options: RegisterOptions): Promise<void>;

  /**
   * Send the complaint back to scrutiny with the magistrate's reason
   * (`POST /registration/{case_id}/send-back/`). `comment` is a single overall note,
   * not per-flag (REF-02). Required and non-empty.
   */
  sendBack(caseId: string, comment: string): Promise<void>;

  /**
   * The case file for a complaint — the sections and bundle the scrutiny officer cleared
   * (`GET /scrutiny/cases/{case_id}/`). Returns `null` when no case has that id.
   */
  getCaseFile(caseId: string): Promise<RegistrationCaseFile | null>;

  /**
   * The raw file content for one document in the case bundle
   * (`GET /cases/{case_id}/case-documents/{document_id}/stream/`).
   */
  openDocument(caseId: string, caseDocumentId: string): Promise<Blob>;

  /**
   * The complaint and its affidavit as one PDF, which the generated bundle documents are
   * pages of (`GET /cases/{case_id}/complaint-pdf/`).
   */
  getComplaintPdf(caseId: string): Promise<Blob>;
}
