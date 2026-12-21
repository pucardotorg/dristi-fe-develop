/**
 * Repository access for the summons. `getSummonsRepository()` is the one place that
 * chooses the implementation, from `NEXT_PUBLIC_DATA_SOURCE` (`lib/data/source.ts`): the
 * demo case (`sandbox.ts`) or the backend (`http.ts`). Works on the server too.
 */

import { repositoryFor, type OnlyContract } from "@/lib/data/source";

import { HttpSummonsRepository } from "./http";
import type { SummonsRepository } from "./repository";
import { SandboxSummonsRepository } from "./sandbox";

export type { SummonsRepository } from "./repository";

export const getSummonsRepository = repositoryFor<SummonsRepository>("summons", {
  sandbox: () => new SandboxSummonsRepository(),
  http: () =>
    new HttpSummonsRepository() satisfies OnlyContract<HttpSummonsRepository, SummonsRepository>,
});
