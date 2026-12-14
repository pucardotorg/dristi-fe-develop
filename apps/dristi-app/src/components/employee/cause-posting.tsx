"use client";

import * as React from "react";

import { useHearingSession } from "@/components/employee/use-hearing-session";
import { useReaderPostsNextHearing } from "@/components/employee/use-next-hearing-entry";
import { setHearingPosting } from "@/lib/employee/hearing-session";
import { NO_CAUSE_POSTING, type CausePosting } from "@/lib/employee/order-draft";

/** Writes part of a hearing's posting, the one value the order and the cause list share. */
export type CausePostingWriter = (change: Partial<CausePosting>) => void;

/**
 * Where a hearing's order writes its next hearing. When the reader enters the next hearing
 * on the cause list, the order and the cause list hold **one** posting (owner,
 * 2026-11-27): whoever sets it first — reader, typist or magistrate — the other sees it,
 * and a change in either place changes both. It is no longer read only in the order: the
 * bench clerk may not have set it yet.
 *
 * Null where the order keeps its own next hearing: the steno enters it, or no hearing is
 * behind the order.
 *
 * A context rather than a prop because several composers draw the Next hearing strip, and
 * the door that opens them is the one place that knows whether a hearing is behind it.
 */
const CausePostingContext = React.createContext<CausePostingWriter | null>(null);

export function useCausePostingWriter(): CausePostingWriter | null {
  return React.useContext(CausePostingContext);
}

/** Shares the next hearing with the cause list when `postingKey` names a hearing's posting. */
export function CausePostingProvider({
  postingKey,
  children,
}: {
  /** The posting's key on the cause list; absent where no hearing is behind the order. */
  postingKey: string | undefined;
  children: React.ReactNode;
}) {
  const readerPosts = useReaderPostsNextHearing();
  const session = useHearingSession();
  const shared = Boolean(postingKey) && readerPosts;
  const posting = postingKey ? (session.postings[postingKey] ?? NO_CAUSE_POSTING) : null;
  const write = React.useCallback<CausePostingWriter>(
    (change) => {
      if (postingKey && posting) setHearingPosting(postingKey, { ...posting, ...change });
    },
    [postingKey, posting],
  );
  return (
    <CausePostingContext.Provider value={shared ? write : null}>
      {children}
    </CausePostingContext.Provider>
  );
}
