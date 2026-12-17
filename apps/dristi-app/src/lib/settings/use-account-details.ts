"use client";

import * as React from "react";

import { getAuthService } from "@/lib/auth";

import { accountDetailsOf, type AccountDetails } from "./account-details";

export type AccountDetailsState =
  { status: "loading" } | { status: "ready"; details: AccountDetails } | { status: "error" };

export type UseAccountDetails = AccountDetailsState & { retry: () => void };

/**
 * The signed-in account as `GET /users/me` has it now, read each time Settings opens:
 * sign-in only reads it once, so a name or approval changed since then shows here.
 * Other tabs need not see it; the caller keeps the stored name in step.
 */
export function useAccountDetails(): UseAccountDetails {
  const [attempt, setAttempt] = React.useState(0);
  const [state, setState] = React.useState<AccountDetailsState & { attempt: number }>({
    status: "loading",
    attempt: 0,
  });

  React.useEffect(() => {
    let cancelled = false;
    getAuthService()
      .getCurrentAccount()
      .then((account) => {
        if (!cancelled) setState({ status: "ready", details: accountDetailsOf(account), attempt });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error", attempt });
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = React.useCallback(() => setAttempt((current) => current + 1), []);
  // A retry shows loading until its own answer lands, without a setState in the effect.
  if (state.attempt !== attempt) return { status: "loading", retry };
  if (state.status === "ready") return { status: "ready", details: state.details, retry };
  return { status: state.status, retry };
}
