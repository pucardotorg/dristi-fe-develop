"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { AdvocateShellHome } from "@/components/advocate/advocate-shell-home";
import { DashboardHomeV2 } from "@/components/advocate/home-v2/dashboard-home-v2";
import { useLocalStorageValue } from "@/hooks/use-local-storage-value";
import { NEW_ADVOCATE_SHELL_KEY, setNewAdvocateShell } from "@/lib/advocate/new-account";
import { AdvocateJoinCaseDialog } from "@/components/advocate/join-case-dialog";
import { useJoinCase } from "@/components/join/join-case-provider";
import { useFlag } from "@/components/flags/flags-provider";
import { useLocale } from "@/components/shell/locale";
import { useProfile } from "@/components/shell/profile";
import { demoJoinCaseFor } from "@/lib/join/content";
import { currentPage, startJoinHandoff } from "@/lib/join/handoff";
import { useJoinResume } from "@/lib/join/use-join-resume";

/**
 * The advocate home — greets the signed-in account (not a fixed fixture name).
 *
 * A summons token in the query (`/advocate?token=…`, carried across sign-in from the
 * `/join/<token>` link) arms the auto join-modal: the advocate lands here and the
 * "Join a case" dialog opens on its own, on the served case — mirroring the litigant
 * `/home`. Everywhere else the modal stays one tap away from the Join-a-case rail; the
 * token only decides whether it opens unprompted. `nocase=1` is the served-but-not-in-CIS
 * path: token present, no case behind it, so nothing auto-opens.
 *
 * The full home is the dashboard (draft 2, owner 2026-12-07): the day's hearings board it
 * replaced lives on `/hearings`.
 */
function AdvocatePage() {
  const { locale } = useLocale();
  const { displayName, switchProfile } = useProfile();
  const router = useRouter();
  const searchParams = useSearchParams();

  const token = searchParams.get("token");
  const hasCase = searchParams.get("nocase") !== "1";
  const summonsCase = token && hasCase ? demoJoinCaseFor(token) : undefined;

  const firstName = displayName.replace(/^Adv\.\s*/, "").split(" ")[0];
  /* A new advocate — just registered, nothing listed — gets the shell home, and only
     the shell: Home must not fall back to the day's hearings (owner, 2026-10-14).
     `?shell=new` makes this browser's advocate the new account, so the rail's Home keeps
     it; `?shell=full` returns to the full home. Signing in as another advocate clears it. */
  const shellParam = searchParams.get("shell");
  React.useEffect(() => {
    if (shellParam === "new") setNewAdvocateShell(true);
    if (shellParam === "full") setNewAdvocateShell(false);
  }, [shellParam]);
  const storedNew = useLocalStorageValue(NEW_ADVOCATE_SHELL_KEY) === "1";
  // The full home (hearings and the rest) is sandbox data: hidden with `FF_HOME_CASES`,
  // which leaves every advocate the shell home.
  const fullHome = useFlag("FF_HOME_CASES");
  const joinCase = useFlag("FF_JOIN_CASE");
  const newAccount = !fullHome || shellParam === "new" || (shellParam !== "full" && storedNew);

  /* Back from the litigant side reopens the pop-up where it left off; Leave lands
     here with it closed, and neither auto-opens it again (row 164). */
  const { resume, returned, endResume } = useJoinResume("summons");
  const { returned: returnedFromJoin } = useJoinCase();
  const [dialogOpen, setDialogOpen] = React.useState(Boolean(resume));
  const [autoOpened, setAutoOpened] = React.useState(returned || returnedFromJoin);

  // Arm the modal once, a beat after landing, so the home paints first.
  React.useEffect(() => {
    if (!summonsCase || autoOpened) return;
    const timer = window.setTimeout(() => {
      setDialogOpen(true);
      setAutoOpened(true);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [summonsCase, autoOpened]);

  return (
    <>
      {newAccount ? (
        <AdvocateShellHome locale={locale} />
      ) : (
        <DashboardHomeV2 firstName={firstName} />
      )}
      {summonsCase && joinCase ? (
        <AdvocateJoinCaseDialog
          key={resume ? "resume" : "fresh"}
          open={dialogOpen}
          onOpenChange={(open) => {
            setDialogOpen(open);
            if (!open) endResume();
          }}
          mode="summons"
          summonsCase={summonsCase}
          resume={resume}
          locale={locale}
          onJoined={() => {
            /* The dialog's done-stage reports the outcome; Your Cases will surface a
               joined case once that screen is built on this shell. */
          }}
          onJoinAsLitigant={(kind, code) => {
            startJoinHandoff({ kind, mode: "summons", code, from: currentPage() });
            setDialogOpen(false);
            // Discovering mid-journey that you are a party (or their PoA holder) hands
            // off to the litigant flow with this case already found (JOIN-20).
            switchProfile();
            router.push(`/home?join=handoff&as=${kind}`);
          }}
        />
      ) : null}
    </>
  );
}

/** The advocate home — greets the signed-in account (not a fixed fixture name). */
export default function Page() {
  return (
    <React.Suspense>
      <AdvocatePage />
    </React.Suspense>
  );
}
