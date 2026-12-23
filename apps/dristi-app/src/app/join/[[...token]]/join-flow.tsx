"use client";

import { setNewAccountShell, setSignedInMobile } from "@/lib/filing/linked-complaints";
import * as React from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";

import { OnboardingModal } from "@/components/onboarding/onboarding-modal";
import { useLocale } from "@/components/shell/locale";
import {
  ACCOUNT_NAME_KEY,
  ADVOCATE_AVAILABLE_KEY,
  PROFILE_ROLE_KEY,
} from "@/components/shell/profile";
import { SignInBlock } from "@/components/sign-in-block";
import { useSummonsCase } from "@/lib/onboarding/use-summons-case";
import { RETURN_PATH_PARAM, safeReturnPath } from "@/lib/auth";

/**
 * `/join/<token>` — the summons URL.
 * `/join`         — reached any other way. No token, so no modal on load.
 *
 * The modal opens 1s after landing and only when a token is present, per the Jul 31
 * decision: someone who found the site through search goes straight to sign-in.
 */

function JoinFlow() {
  const params = useParams<{ token?: string[] }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = params?.token?.[0];

  // The app-wide language, so a choice made here is kept in the cookie and carries
  // into the product after sign-in.
  const { locale, setLocale } = useLocale();
  const [open, setOpen] = React.useState(false);

  // Auth succeeded — cross into the product.
  //
  // Every permutation of this screen (sign in / create account × litigant / advocate)
  // lands on the shared shell now, because that is where the product lives: pending
  // tasks, filings, the join landing. The original portals (/home, /advocate) still
  // exist — team case-access management lives there and nothing is deleted — but they
  // are no longer where the front door opens.
  //
  // The one exception is a summons token. That journey — the auto join-modal armed
  // with the served case, the accused/advocate split the QR cannot make — is built
  // into those portals and works; it keeps routing there until the summons journey is
  // ported onto the shell like the manual join was. Two litigant registration flags
  // (deferred ID, incomplete profile) ride only the portal route for the same reason:
  // the reminders they arm live there today.
  const goHome = React.useCallback(
    (options: {
      idSkipped?: boolean;
      profileIncomplete?: boolean;
      role: "litigant" | "advocate";
      /** Null when the backend did not say — sign-in does not return a name yet. */
      name: string | null;
      mobile: string;
    }) => {
      const advocate = options.role === "advocate";
      // Session-lite: remember the role + whether an advocate profile exists, so the
      // shell opens as this account. A base litigant has no advocate profile until they
      // elevate (Settings); an advocate account has one.
      window.localStorage.setItem(PROFILE_ROLE_KEY, advocate ? "advocate" : "litigant");
      window.localStorage.setItem(ADVOCATE_AVAILABLE_KEY, advocate ? "true" : "false");
      // The account's name is fixed here; switching profile later changes the role,
      // not the person. A backend sign-in does not return the name yet, so the number
      // stands in for it rather than another person's demo name.
      window.localStorage.setItem(ACCOUNT_NAME_KEY, options.name || `+91 ${options.mobile}`);
      // The litigant opens as a new account: no complaints from earlier signing links on
      // its home (owner, 2026-10-14).
      setNewAccountShell(!advocate);
      setSignedInMobile(advocate ? null : (options?.mobile ?? null));

      if (!token) {
        // Signing in again after the session ended mid-use: back to the page it ended on
        // (`SessionEndedDialog`). Replaced, so Back does not return to the sign-in.
        const returnTo = safeReturnPath(searchParams.get(RETURN_PATH_PARAM));
        if (returnTo) {
          router.replace(returnTo);
          return;
        }
        // Land on the role home, not the task list. Pending Tasks stays a nav
        // destination; a fresh sign-in belongs on a home.
        router.push(advocate ? "/advocate" : "/home");
        return;
      }

      const query = new URLSearchParams();
      query.set("token", token);
      if (searchParams.get("nocase") === "1") query.set("nocase", "1");
      if (!advocate && options.idSkipped) query.set("noid", "1");
      if (!advocate && options.profileIncomplete) query.set("profile", "missing");
      if (locale !== "en") query.set("lang", locale);
      const qs = query.toString();
      router.push(`${advocate ? "/advocate" : "/home"}${qs ? `?${qs}` : ""}`);
    },
    [token, searchParams, locale, router],
  );

  // The case the summons points to, from the walkthrough's repository. `?nocase=1`
  // exercises the no-data path: the flow must stay usable when the token is expired or
  // the case is not yet in CIS. Derived, never held in state, so there is no render
  // where the summary is silently wrong.
  const summonsCase = useSummonsCase(token);
  const caseSummary =
    summonsCase.status === "ready" && searchParams.get("nocase") !== "1"
      ? summonsCase.summary
      : undefined;
  // Settled: loaded, refused, or not connected. Until then the walkthrough waits, so it
  // never opens on fallbacks and then fills in.
  const caseSettled = summonsCase.status !== "loading";

  React.useEffect(() => {
    if (!token || !caseSettled) return;
    const timer = window.setTimeout(() => setOpen(true), 1000);
    return () => window.clearTimeout(timer);
  }, [token, caseSettled]);

  return (
    <>
      <SignInBlock
        locale={locale}
        onLocaleChange={setLocale}
        onSeekHelp={() => setOpen(true)}
        onSignedIn={(account) => goHome(account)}
        // Registration reaches this only for roles that need no court approval
        // (litigant, power of attorney); both open the litigant portal.
        onRegistered={(result) => goHome({ ...result, role: "litigant" })}
        // The token is the only thing that tells us this person was served. It changes
        // the explainer's headline, never its availability: the modal is one tap away
        // for everyone, and it runs on fallbacks when there is no case to show.
        summoned={Boolean(token)}
      />
      <OnboardingModal
        open={open}
        onOpenChange={setOpen}
        caseSummary={caseSummary}
        token={token}
        caseNotConnected={summonsCase.status === "not-connected"}
        locale={locale}
        onLocaleChange={setLocale}
      />
    </>
  );
}

export function JoinPage() {
  return (
    <React.Suspense>
      <JoinFlow />
    </React.Suspense>
  );
}
