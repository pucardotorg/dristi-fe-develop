"use client";

import * as React from "react";

/** What checking an access code can come back with. */
export type CodeAnswer = "match" | "wrong" | "slow" | "offline";

export const CODE_ANSWERS: readonly CodeAnswer[] = ["match", "wrong", "slow", "offline"];

/** Where the check stands: at rest, asking, asking for too long, or refused. */
export type CodeCheck = "idle" | "checking" | "slow" | "wrong" | "offline";

/** How long the sandbox takes to answer, and when a wait is called long. */
const ANSWER_MS = 900;
const SLOW_AFTER_MS = 3000;
const SLOW_ANSWER_MS = 7000;

/**
 * Checks the six-digit access code of a case being joined, for both join windows
 * (design critique, Dec 24). There is no backend for this yet: the sandbox menu picks the
 * answer and any code matches by default. Engineering replaces the timer in `check`.
 */
export function useCodeCheck({ onMatch, onWrong }: { onMatch: () => void; onWrong: () => void }) {
  const [check, setCheck] = React.useState<CodeCheck>("idle");
  const [answer, setAnswer] = React.useState<CodeAnswer>("match");
  const timers = React.useRef<number[]>([]);

  const stop = React.useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);
  React.useEffect(() => stop, [stop]);

  /** Drop the answer, and any check still running: the code changed, or the step did. */
  const clear = React.useCallback(() => {
    stop();
    setCheck("idle");
  }, [stop]);

  const busy = check === "checking" || check === "slow";

  function start() {
    if (busy) return;
    stop();
    setCheck("checking");
    const after = (ms: number, act: () => void) => timers.current.push(window.setTimeout(act, ms));
    if (answer === "slow") after(SLOW_AFTER_MS, () => setCheck("slow"));
    after(answer === "slow" ? SLOW_ANSWER_MS : ANSWER_MS, () => {
      if (answer === "wrong" || answer === "offline") {
        setCheck(answer);
        if (answer === "wrong") onWrong();
        return;
      }
      setCheck("idle");
      onMatch();
    });
  }

  return { check, busy, start, clear, answer, setAnswer };
}
