/**
 * Repository access for the registration queue. `getRegistrationRepository()` is the
 * one place that chooses the implementation, from `NEXT_PUBLIC_DATA_SOURCE`
 * (`lib/data/source.ts`): the demo fixtures (`sandbox.ts`) or the backend (`http.ts`).
 */

import { repositoryFor, type OnlyContract } from "@/lib/data/source";

import { HttpRegistrationRepository } from "./http";
import type { RegistrationRepository } from "./repository";
import { SandboxRegistrationRepository } from "./sandbox";

export type { RegistrationRepository } from "./repository";

export const getRegistrationRepository = repositoryFor<RegistrationRepository>("registration", {
  sandbox: () => new SandboxRegistrationRepository(),
  http: () =>
    new HttpRegistrationRepository() satisfies OnlyContract<
      HttpRegistrationRepository,
      RegistrationRepository
    >,
});
