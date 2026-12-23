/**
 * Repository access for vakalatnama. `getRepository()` chooses the implementation once,
 * on first use, from `NEXT_PUBLIC_DATA_SOURCE` (`lib/data/source.ts`): the sandbox
 * (`indexeddb.ts`) or the backend (`http.ts`). Screens call it through the feature's
 * store or hook.
 */

import { browserOnly, repositoryFor, type OnlyContract } from "@/lib/data/source";

import { HttpVakalatnamaRepository } from "./http";
import { IndexedDbVakalatnamaRepository } from "./indexeddb";
import type { VakalatnamaRepository } from "./repository";

export type { VakalatnamaRepository } from "./repository";

export const getRepository = repositoryFor<VakalatnamaRepository>("vakalatnama", {
  sandbox: browserOnly("vakalatnama", () => new IndexedDbVakalatnamaRepository()),
  http: () =>
    new HttpVakalatnamaRepository() satisfies OnlyContract<
      HttpVakalatnamaRepository,
      VakalatnamaRepository
    >,
});
