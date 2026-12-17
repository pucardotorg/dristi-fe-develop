/**
 * Persistence contract for the registration-approval queue.
 *
 * Covers the approver-side view: the queue of pending registrations assigned to
 * this officer, the history of their decisions, and the approve / reject operations.
 *
 * Two implementations answer it: `sandbox.ts` (design, demo data from
 * `lib/employee/approve-registrations`) and `http.ts` (engineering, connects to
 * `GET /dristi-requests/approvals/` and `POST /dristi-requests/approvals/{id}/decide/`).
 * `index.ts` picks one by `NEXT_PUBLIC_DATA_SOURCE`; screens do not change.
 *
 * The `id` on every `RegistrationRequest` is the backend approval's UUID
 * (`RequestApproval.id`). In the sandbox it matches the demo row's own id.
 */

import type {
  DecidedRegistration,
  RegistrationOutcome,
  RegistrationRequest,
} from "@/lib/employee/approve-registrations";

export interface ApproveRegistrationsRepository {
  /**
   * Pending registrations assigned to this officer.
   * Covers advocates (`ADVOCATE_REGISTRATION`) and clerks (`CLERK_REGISTRATION`).
   */
  listPendingRegistrations(): Promise<RegistrationRequest[]>;
  /**
   * Total count of pending registrations — the number behind the sidebar badge.
   * Cheaper than `listPendingRegistrations`: no detail fetches, honours pagination.
   */
  countPendingRegistrations(): Promise<number>;
  /**
   * Registrations this officer has already decided, filtered by outcome.
   */
  listDecidedRegistrations(outcome: RegistrationOutcome): Promise<DecidedRegistration[]>;
  /**
   * Approve a pending registration.
   * `id` is `RegistrationRequest.id` — the approval's own id.
   */
  approveRegistration(id: string): Promise<void>;
  /**
   * Reject a pending registration with a mandatory free-text reason (`REG-22`).
   * `id` is `RegistrationRequest.id` — the approval's own id.
   */
  rejectRegistration(id: string, reason: string): Promise<void>;
}
