/**
 * The walkthrough repository against the DRISTI backend. Engineering owns this file.
 *
 * It implements the contract (`repository.ts`) one method at a time. Until a method
 * exists, calling it rejects with `NotIntegratedError` ("onboarding.getSummonsCase is
 * not connected to the backend yet").
 */

import type { OnboardingRepository } from "./repository";

export class HttpOnboardingRepository implements Partial<OnboardingRepository> {}
