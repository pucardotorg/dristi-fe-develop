/**
 * Repository access for advocate. `getRepository()` chooses the implementation once,
 * on first use, from `NEXT_PUBLIC_DATA_SOURCE` (`lib/data/source.ts`): the sandbox
 * (`indexeddb.ts`) or the backend (`http.ts`). Screens call it through the feature's
 * store or hook.
 */

import { browserOnly, repositoryFor, type OnlyContract } from "@/lib/data/source";

import { HttpAdvocateRepository } from "./http";
import { IndexedDbAdvocateRepository } from "./indexeddb";
import type { AdvocateRepository } from "./repository";

export type { AdvocateRepository } from "./repository";

export const getRepository = repositoryFor<AdvocateRepository>("advocate", {
  sandbox: browserOnly("advocate", () => new IndexedDbAdvocateRepository()),
  http: () =>
    new HttpAdvocateRepository() satisfies OnlyContract<HttpAdvocateRepository, AdvocateRepository>,
});
