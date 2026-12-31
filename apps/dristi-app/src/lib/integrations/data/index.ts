/**
 * Repository access for integrations. `getRepository()` chooses the implementation once,
 * on first use, from `NEXT_PUBLIC_DATA_SOURCE` (`lib/data/source.ts`): the sandbox
 * (`indexeddb.ts`) or the backend (`http.ts`). Screens call it through the feature's
 * store or hook.
 */

import { browserOnly, repositoryFor, type OnlyContract } from "@/lib/data/source";

import { HttpIntegrationsRepository } from "./http";
import { IndexedDbIntegrationsRepository } from "./indexeddb";
import type { IntegrationsRepository } from "./repository";

export type { IntegrationsRepository } from "./repository";

export const getRepository = repositoryFor<IntegrationsRepository>("integrations", {
  sandbox: browserOnly("integrations", () => new IndexedDbIntegrationsRepository()),
  http: () =>
    new HttpIntegrationsRepository() satisfies OnlyContract<
      HttpIntegrationsRepository,
      IntegrationsRepository
    >,
});
