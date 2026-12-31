/**
 * The summons repository against the DRISTI backend. Engineering owns this file.
 *
 * It implements the contract (`repository.ts`) one method at a time. Until a method
 * exists, calling it rejects with `NotIntegratedError` ("summons.getSummons is not
 * connected to the backend yet").
 *
 * Empty for now: the summons is a server component, and `@/lib/api` works only in the
 * browser until server-side fetching is added (see `lib/api/README.md`).
 */

import type { SummonsRepository } from "./repository";

export class HttpSummonsRepository implements Partial<SummonsRepository> {}
