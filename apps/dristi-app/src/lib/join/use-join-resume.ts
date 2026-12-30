"use client";

import * as React from "react";

import { clearJoinReturn, pendingJoinReturn, type JoinHandoffKind } from "./handoff";

/** Where the advocate pop-up picks up after the litigant side pressed Back. */
export type JoinResume = { code: string; kind: JoinHandoffKind };

/**
 * For a page that hosts the advocate join pop-up: when the person pressed Back on the
 * litigant side, the pop-up reopens here on "How are you joining this case?" with the
 * case and the verified code kept (row 164). `endResume` drops it once the pop-up
 * closes, so the next open starts fresh. Leave lands here with nothing to reopen.
 */
export function useJoinResume(mode: "summons" | "manual"): {
  resume: JoinResume | null;
  /** True when this page was reached by switching back, Back or Leave: a summons
   *  page must not auto-open its pop-up again on top. */
  returned: boolean;
  endResume: () => void;
} {
  // Read without clearing: the initializers can run twice in development.
  const [returned] = React.useState(() => pendingJoinReturn() !== null);
  const [resume, setResume] = React.useState<JoinResume | null>(() => {
    const pending = pendingJoinReturn();
    return pending?.reason === "back" && pending.mode === mode
      ? { code: pending.code, kind: pending.kind }
      : null;
  });
  React.useEffect(() => {
    // Only its own: the app-wide window and a summons page each wait for their own return.
    if (pendingJoinReturn()?.mode === mode) clearJoinReturn();
  }, [mode]);
  const endResume = React.useCallback(() => setResume(null), []);
  return { resume, returned, endResume };
}
