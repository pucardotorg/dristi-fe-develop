/**
 * Repository access for the scrutiny queue. `getScrutinyRepository()` is the one place
 * that chooses the implementation, from `NEXT_PUBLIC_DATA_SOURCE` (`lib/data/source.ts`):
 * the demo fixtures (`sandbox.ts`) or the backend (`http.ts`).
 */

import { repositoryFor, type OnlyContract } from "@/lib/data/source";

import { HttpScrutinyRepository } from "./http";
import type { ScrutinyRepository } from "./repository";
import { SandboxScrutinyRepository } from "./sandbox";

export type { ScrutinyRepository, ScrutinyQueueParams, ScrutinyQueuePage } from "./repository";

export const getScrutinyRepository = repositoryFor<ScrutinyRepository>("scrutiny", {
  sandbox: () => new SandboxScrutinyRepository(),
  http: () =>
    new HttpScrutinyRepository() satisfies OnlyContract<HttpScrutinyRepository, ScrutinyRepository>,
});
