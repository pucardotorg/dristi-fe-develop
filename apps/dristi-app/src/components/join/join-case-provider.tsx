"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";

import type { AdvocateJoinResult } from "@/components/advocate/join-case-dialog";
import { useLocale } from "@/components/shell/locale";
import { useProfile } from "@/components/shell/profile";
import { currentPage, startJoinHandoff } from "@/lib/join/handoff";
import { useJoinResume } from "@/lib/join/use-join-resume";

/* Every screen has the way in; the journey itself loads the first time it opens. */
const AdvocateJoinCaseDialog = dynamic(
  () =>
    import("@/components/advocate/join-case-dialog").then(
      (module) => module.AdvocateJoinCaseDialog,
    ),
  { ssr: false },
);

type JoinCaseValue = {
  /** Open Join a case over whatever screen is showing. */
  openJoinCase: () => void;
  /** Cases joined this visit, newest first. */
  joined: AdvocateJoinResult[];
  /** This screen was reached by switching back from the litigant side of a join. */
  returned: boolean;
};

const JoinCaseContext = React.createContext<JoinCaseValue | null>(null);

export function useJoinCase(): JoinCaseValue {
  const value = React.useContext(JoinCaseContext);
  if (!value) throw new Error("useJoinCase needs JoinCaseProvider (AppShell mounts it)");
  return value;
}

/**
 * One Join a case window for the whole app, so it opens over the screen the advocate is on
 * and closes back onto it (design critique, Dec 24). It used to live on Cases, and every
 * other way in went there first. A litigant's join stays on their own home.
 */
export function JoinCaseProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { locale } = useLocale();
  const { profileRole, switchProfile } = useProfile();
  /* Back from the litigant side reopens the pop-up where it left off (row 164). */
  const { resume, returned, endResume } = useJoinResume("manual");
  const [open, setOpen] = React.useState(Boolean(resume));
  const [used, setUsed] = React.useState(Boolean(resume));
  const [joined, setJoined] = React.useState<AdvocateJoinResult[]>([]);

  const openJoinCase = React.useCallback(() => {
    setUsed(true);
    setOpen(true);
  }, []);
  const value = React.useMemo(
    () => ({ openJoinCase, joined, returned }),
    [openJoinCase, joined, returned],
  );

  return (
    <JoinCaseContext.Provider value={value}>
      {children}
      {used ? (
        <AdvocateJoinCaseDialog
          key={resume ? "resume" : "fresh"}
          open={open}
          onOpenChange={(next) => {
            setOpen(next);
            if (!next) endResume();
          }}
          mode="manual"
          resume={resume}
          locale={locale}
          onJoined={(result) =>
            setJoined((current) => [
              result,
              ...current.filter((entry) => entry.joinCase.cnr !== result.joinCase.cnr),
            ])
          }
          onJoinAsLitigant={(kind, code) => {
            startJoinHandoff({ kind, mode: "manual", code, from: currentPage() });
            setOpen(false);
            if (profileRole === "advocate") switchProfile();
            // Carry on with the case already found and verified (JOIN-20).
            router.push(`/home?join=handoff&as=${kind}`);
          }}
        />
      ) : null}
    </JoinCaseContext.Provider>
  );
}
