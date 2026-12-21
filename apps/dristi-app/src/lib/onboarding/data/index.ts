/**
 * Repository access for the summons walkthrough. `getOnboardingRepository()` is the one
 * place that chooses the implementation, from `NEXT_PUBLIC_DATA_SOURCE`
 * (`lib/data/source.ts`): the demo fixture (`sandbox.ts`) or the backend (`http.ts`).
 */

import { repositoryFor, type OnlyContract } from "@/lib/data/source";

import { HttpOnboardingRepository } from "./http";
import type { OnboardingRepository } from "./repository";
import { SandboxOnboardingRepository } from "./sandbox";

export type { OnboardingRepository } from "./repository";

export const getOnboardingRepository = repositoryFor<OnboardingRepository>("onboarding", {
  sandbox: () => new SandboxOnboardingRepository(),
  http: () =>
    new HttpOnboardingRepository() satisfies OnlyContract<
      HttpOnboardingRepository,
      OnboardingRepository
    >,
});
