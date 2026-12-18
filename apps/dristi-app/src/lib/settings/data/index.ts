/**
 * Repository access for settings. `getRepository()` chooses the implementation once,
 * on first use, from `NEXT_PUBLIC_DATA_SOURCE` (`lib/data/source.ts`): the sandbox
 * (`indexeddb.ts`) or the backend (`http.ts`). Screens call it through the feature's
 * store or hook.
 */

import { browserOnly, repositoryFor, type OnlyContract } from "@/lib/data/source";

import { HttpSettingsRepository } from "./http";
import { IndexedDbSettingsRepository } from "./indexeddb";
import type { SettingsRepository } from "./repository";

export type { SettingsRepository } from "./repository";

export const getRepository = repositoryFor<SettingsRepository>("settings", {
  sandbox: browserOnly("settings", () => new IndexedDbSettingsRepository()),
  http: () =>
    new HttpSettingsRepository() satisfies OnlyContract<HttpSettingsRepository, SettingsRepository>,
});
