"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import {
  ACCOUNT_NAME_KEY,
  ADVOCATE_AVAILABLE_KEY,
  PROFILE_ROLE_KEY,
} from "@/components/shell/profile";
import { removeLocalStorageValue, useLocalStorageValue } from "@/hooks/use-local-storage-value";
import { checkReturningSession, getAuthService } from "@/lib/auth";
import { AUTH_SOURCE } from "@/lib/data/source";
import { useMounted } from "@/lib/filing/store";
import { cn } from "@/lib/utils";

/**
 * The other half of `RequireSignIn`: on a sign-in page (`/`, `/citizen`), someone still
 * signed in goes to their home instead of being asked to sign in again. That is the
 * person who closed the tab and came back: the backend cookie and the sign-in hint both
 * outlive the tab.
 *
 * The hint is checked against the backend first (`checkReturningSession`), so an expired
 * session is not sent into a home where nothing loads: its stale hint is cleared and the
 * page shows. The home opened is the profile the hint names, the same one sign-in opens
 * (`join-flow.tsx`).
 *
 * The page stays hidden until that is settled, so nobody sees it and then loses it: a
 * signed-in person sees nothing and then their home, never the sign-in form first. The
 * hint is only readable once the page is running in the browser, so everyone gets an
 * empty first frame; without the hint the page shows as soon as it runs. It is hidden,
 * not left out, so the server still sends it and nothing remounts when it shows.
 *
 * Signing in on `/citizen` writes the hint too, and sign-in then opens the home itself.
 * This check may start in that moment; the page leaving cancels it, so it never opens a
 * second home.
 */
export function RedirectIfSignedIn({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const mounted = useMounted();
  const role = useLocalStorageValue(PROFILE_ROLE_KEY);
  const hasHint = mounted && role !== null;
  // The hint the backend has already answered for without opening a home (an outage);
  // the page then shows. Derived rather than set on entry, so no render flips it back.
  const [settledFor, setSettledFor] = React.useState<string | null>(null);
  const checking = hasHint && settledFor !== role;

  React.useEffect(() => {
    if (!hasHint) return;
    let cancelled = false;
    void checkReturningSession({
      hasHint,
      trustHint: AUTH_SOURCE === "sandbox",
      getCurrentAccount: () => getAuthService().getCurrentAccount(),
    }).then((session) => {
      if (cancelled) return;
      if (session === "valid") {
        router.replace(role === "advocate" ? "/advocate" : "/home");
        return;
      }
      if (session === "expired") {
        // Clearing the hint ends the check: with no hint the page shows.
        removeLocalStorageValue(PROFILE_ROLE_KEY);
        removeLocalStorageValue(ADVOCATE_AVAILABLE_KEY);
        removeLocalStorageValue(ACCOUNT_NAME_KEY);
        return;
      }
      setSettledFor(role);
    });
    return () => {
      cancelled = true;
    };
  }, [hasHint, role, router]);

  // `visibility: hidden` passes through the `contents` wrapper to everything inside, and
  // takes it out of the tab order and the accessibility tree too.
  return <div className={cn("contents", (!mounted || checking) && "invisible")}>{children}</div>;
}
