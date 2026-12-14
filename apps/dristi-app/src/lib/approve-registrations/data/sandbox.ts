/**
 * Sandbox implementation of `ApproveRegistrationsRepository`.
 *
 * Returns the in-memory demo queue from `lib/employee/approve-registrations.ts`.
 * Approve and reject are no-ops: the screen manages its own optimistic state, so
 * decisions are reflected immediately without touching any store. Data persists only
 * for the lifetime of the page — a reload resets the queue, which is the expected
 * sandbox behaviour for a demo.
 */

import { DECIDED_REGISTRATIONS, REGISTRATIONS_QUEUE } from "@/lib/employee/approve-registrations";
import type {
  DecidedRegistration,
  RegistrationOutcome,
  RegistrationRequest,
} from "@/lib/employee/approve-registrations";

import type { ApproveRegistrationsRepository } from "./repository";

export class SandboxApproveRegistrationsRepository implements ApproveRegistrationsRepository {
  async listPendingRegistrations(): Promise<RegistrationRequest[]> {
    return [...REGISTRATIONS_QUEUE];
  }

  async countPendingRegistrations(): Promise<number> {
    return REGISTRATIONS_QUEUE.length;
  }

  async listDecidedRegistrations(outcome: RegistrationOutcome): Promise<DecidedRegistration[]> {
    return DECIDED_REGISTRATIONS.filter((entry) => entry.outcome === outcome);
  }

  async approveRegistration(id: string): Promise<void> {
    const idx = REGISTRATIONS_QUEUE.findIndex((r) => r.id === id);
    if (idx !== -1) REGISTRATIONS_QUEUE.splice(idx, 1);
  }

  async rejectRegistration(id: string, _reason: string): Promise<void> {
    const idx = REGISTRATIONS_QUEUE.findIndex((r) => r.id === id);
    if (idx !== -1) REGISTRATIONS_QUEUE.splice(idx, 1);
  }
}
