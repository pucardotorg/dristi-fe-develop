/**
 * Repository access for the approve-registrations screen. `getRepository()` is the one place
 * that picks the implementation, from `NEXT_PUBLIC_DATA_SOURCE` (`lib/data/source.ts`):
 * the in-browser sandbox (`sandbox.ts`) or the DRISTI backend (`http.ts`).
 */

import { repositoryFor, type OnlyContract } from "@/lib/data/source";

import { HttpApproveRegistrationsRepository } from "./http";
import { SandboxApproveRegistrationsRepository } from "./sandbox";
import type { ApproveRegistrationsRepository } from "./repository";

export type { ApproveRegistrationsRepository } from "./repository";

export const getRepository = repositoryFor<ApproveRegistrationsRepository>("approveRegistrations", {
  sandbox: () => new SandboxApproveRegistrationsRepository(),
  http: () =>
    new HttpApproveRegistrationsRepository() satisfies OnlyContract<
      HttpApproveRegistrationsRepository,
      ApproveRegistrationsRepository
    >,
});
