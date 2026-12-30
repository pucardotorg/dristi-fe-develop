"use client";

import { isNotIntegratedError } from "@/lib/data/source";

import { getRepository } from "./data";

/** How a check of the current password came out. */
export type CurrentPasswordCheck = "right" | "wrong" | "not-connected" | "failed";

/**
 * Checks the signed-in court login's current password, for Change password's first step
 * (stakeholder review C4, 9 Dec 2026). Nothing is kept, so other tabs need not see it.
 */
export function useCheckCurrentPassword(): (password: string) => Promise<CurrentPasswordCheck> {
  return async (password) => {
    try {
      return (await getRepository().checkCurrentPassword(password)) ? "right" : "wrong";
    } catch (error) {
      if (isNotIntegratedError(error)) {
        console.warn(error.message);
        return "not-connected";
      }
      return "failed";
    }
  };
}
