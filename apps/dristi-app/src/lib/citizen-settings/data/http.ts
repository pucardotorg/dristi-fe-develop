/**
 * The citizen-settings repository against the DRISTI backend. Engineering owns this file.
 *
 * It implements the contract (`repository.ts`) one method at a time, as the backend's
 * endpoints arrive, calling them through `@/lib/api` and translating backend shapes
 * into the app's types here, so backend naming never reaches a screen. Until a method
 * exists, calling it rejects with `NotIntegratedError` ("citizen-settings.<method> is not
 * connected to the backend yet").
 *
 * No endpoints yet; none are guessed.
 */

import type { CitizenSettingsRepository } from "./repository";

export class HttpCitizenSettingsRepository implements Partial<CitizenSettingsRepository> {}
