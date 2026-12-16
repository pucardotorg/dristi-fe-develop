/**
 * Repository access for court-settings. `getRepository()` chooses the implementation once,
 * on first use, from `NEXT_PUBLIC_DATA_SOURCE` (`lib/data/source.ts`): the sandbox
 * (`indexeddb.ts`) or the backend (`http.ts`). Screens call it through the feature's
 * store or hook.
 */

import { browserOnly, repositoryFor, type OnlyContract } from "@/lib/data/source";

import { HttpCourtSettingsRepository } from "./http";
import { IndexedDbCourtSettingsRepository } from "./indexeddb";
import type { CourtSettingsRepository } from "./repository";

export type { CourtSettingsRepository } from "./repository";

export const getRepository = repositoryFor<CourtSettingsRepository>("court-settings", {
  sandbox: browserOnly("court-settings", () => new IndexedDbCourtSettingsRepository()),
  http: () =>
    new HttpCourtSettingsRepository() satisfies OnlyContract<
      HttpCourtSettingsRepository,
      CourtSettingsRepository
    >,
});
