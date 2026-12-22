"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { useProfile } from "@/components/shell/profile";
import { getAuthService, signOutCitizen } from "@/lib/auth";
import { forgetHomeVisit } from "@/lib/advocate/home-visit";
import { setNewAccountShell, setSignedInMobile } from "@/lib/filing/linked-complaints";

/**
 * Where to go once signed out. A path is reached by the app's router, as Sign out does.
 * `{ reload }` loads the page afresh instead: the sign-in guard (`RequireSignIn`) sends
 * anyone without the sign-in hint to the plain sign-in, and its redirect would overtake
 * a router move that carries a return path. A fresh load also drops everything the
 * ended session left in memory.
 */
export type SignOutDestination = string | { reload: string };

/**
 * Sign the citizen out and leave (the citizen sign-in by default). The
 * ordered sequence — end the backend session while its cookie is still present, then
 * clear local state and leave — is `signOutCitizen` (see its note); here we only wire
 * the steps, for the profile menu's Sign out and the session-ended dialog alike.
 *
 * The profile provider's `signOut` clears the `dristi-demo-*` hints (the sign-in hint
 * the guard reads). The litigant's signed-in mobile and the fresh-shell flag are
 * session-lite state set at login by the filing side (`linked-complaints.ts`), so they
 * have to be cleared too — otherwise the previous person's number survives into the next
 * sign-in on this browser and the home keeps listing complaints that name it.
 */
export function useCitizenSignOut(): (to?: SignOutDestination) => Promise<void> {
  const { signOut } = useProfile();
  const router = useRouter();
  return React.useCallback(
    (to: SignOutDestination = "/citizen") =>
      signOutCitizen({
        endSession: () => getAuthService().signOut(),
        /* The Home's in-memory visit (last Home loaded, motion already played) goes with the
           profile, so the next sign-in in this tab starts fresh. */
        clearProfile: () => {
          signOut();
          forgetHomeVisit();
        },
        clearFilingSession: () => {
          setSignedInMobile(null);
          setNewAccountShell(false);
        },
        leave: () => {
          if (typeof to === "string") router.replace(to);
          else window.location.replace(to.reload);
        },
      }),
    [signOut, router],
  );
}
