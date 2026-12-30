/**
 * Repository access for citizen-settings. `getRepository()` chooses the implementation once,
 * on first use, from `NEXT_PUBLIC_DATA_SOURCE` (`lib/data/source.ts`): the sandbox
 * (`indexeddb.ts`) or the backend (`http.ts`). Screens call it through the feature's
 * store or hook.
 */

import { browserOnly, repositoryFor, type OnlyContract } from "@/lib/data/source";

import { HttpCitizenSettingsRepository } from "./http";
import { IndexedDbCitizenSettingsRepository } from "./indexeddb";
import type { CitizenSettingsRepository } from "./repository";

export type { CitizenSettingsRepository } from "./repository";

export const getRepository = repositoryFor<CitizenSettingsRepository>("citizen-settings", {
  sandbox: browserOnly("citizen-settings", () => new IndexedDbCitizenSettingsRepository()),
  http: () =>
    new HttpCitizenSettingsRepository() satisfies OnlyContract<
      HttpCitizenSettingsRepository,
      CitizenSettingsRepository
    >,
});
