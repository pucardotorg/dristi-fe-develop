/**
 * The vakalatnama repository against the DRISTI backend. Engineering owns this file.
 *
 * It implements the contract (`repository.ts`) one method at a time, as the backend's
 * endpoints arrive, calling them through `@/lib/api` and translating backend shapes
 * into the app's types here, so backend naming never reaches a screen. Until a method
 * exists, calling it rejects with `NotIntegratedError` ("vakalatnama.<method> is not
 * connected to the backend yet").
 *
 * No endpoints yet; none are guessed.
 */

import type { VakalatnamaRepository } from "./repository";

export class HttpVakalatnamaRepository implements Partial<VakalatnamaRepository> {}
