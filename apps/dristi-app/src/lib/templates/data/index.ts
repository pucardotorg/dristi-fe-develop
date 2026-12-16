/**
 * Repository access for templates. `getRepository()` chooses the implementation once,
 * on first use, from `NEXT_PUBLIC_DATA_SOURCE` (`lib/data/source.ts`): the sandbox
 * (`indexeddb.ts`) or the backend (`http.ts`). Screens call it through the feature's
 * store or hook.
 */

import { browserOnly, repositoryFor, type OnlyContract } from "@/lib/data/source";

import { HttpTemplatesRepository } from "./http";
import { IndexedDbTemplatesRepository } from "./indexeddb";
import type { TemplatesRepository } from "./repository";

export type { TemplatesRepository } from "./repository";

export const getRepository = repositoryFor<TemplatesRepository>("templates", {
  sandbox: browserOnly("templates", () => new IndexedDbTemplatesRepository()),
  http: () =>
    new HttpTemplatesRepository() satisfies OnlyContract<
      HttpTemplatesRepository,
      TemplatesRepository
    >,
});
