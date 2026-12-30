/**
 * Repository access for process. `getRepository()` chooses the implementation once,
 * on first use, from `NEXT_PUBLIC_DATA_SOURCE` (`lib/data/source.ts`): the sandbox
 * (`indexeddb.ts`) or the backend (`http.ts`). Screens call it through the feature's
 * store or hook.
 */

import { browserOnly, repositoryFor, type OnlyContract } from "@/lib/data/source";

import { HttpProcessRepository } from "./http";
import { IndexedDbProcessRepository } from "./indexeddb";
import type { ProcessRepository } from "./repository";

export type { ProcessRepository } from "./repository";

export const getRepository = repositoryFor<ProcessRepository>("process", {
  sandbox: browserOnly("process", () => new IndexedDbProcessRepository()),
  http: () =>
    new HttpProcessRepository() satisfies OnlyContract<HttpProcessRepository, ProcessRepository>,
});
