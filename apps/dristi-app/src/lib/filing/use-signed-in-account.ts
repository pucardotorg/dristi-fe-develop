"use client";

/**
 * Who is signed in, for a page reached from a link (a co-signer's signing link): read when
 * the page opens and read again once they sign in on it, which the filing area's
 * `ProfileProvider` (read once) would not notice.
 */

import * as React from "react";

import { getAuthService, type CurrentAccount } from "@/lib/auth";

export type SignedInState =
  | { status: "checking" }
  | { status: "signed-out" }
  | { status: "signed-in"; account: CurrentAccount };

export function useSignedInAccount(): { state: SignedInState; refresh: () => void } {
  const [state, setState] = React.useState<SignedInState>({ status: "checking" });
  const [tick, setTick] = React.useState(0);

  React.useEffect(() => {
    let live = true;
    getAuthService()
      .getCurrentAccount()
      .then(
        (account) => {
          if (live) setState({ status: "signed-in", account });
        },
        // No session, or it ended: they sign in on the page.
        () => {
          if (live) setState({ status: "signed-out" });
        },
      );
    return () => {
      live = false;
    };
  }, [tick]);

  const refresh = React.useCallback(() => {
    setState({ status: "checking" });
    setTick((n) => n + 1);
  }, []);
  return { state, refresh };
}
