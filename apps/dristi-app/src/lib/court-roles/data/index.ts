/**
 * Repository access for court sign-in. `getCourtRolesRepository()` is the one place that
 * chooses the implementation, from `NEXT_PUBLIC_DATA_SOURCE` (`lib/data/source.ts`): the
 * demo accounts (`sandbox.ts`) or the backend (`http.ts`).
 */

import { repositoryFor, type OnlyContract } from "@/lib/data/source";

import { HttpCourtRolesRepository } from "./http";
import type { CourtRolesRepository } from "./repository";
import { SandboxCourtRolesRepository } from "./sandbox";

export type { CourtRolesRepository } from "./repository";

export const getCourtRolesRepository = repositoryFor<CourtRolesRepository>("courtRoles", {
  sandbox: () => new SandboxCourtRolesRepository(),
  http: () =>
    new HttpCourtRolesRepository() satisfies OnlyContract<
      HttpCourtRolesRepository,
      CourtRolesRepository
    >,
});
