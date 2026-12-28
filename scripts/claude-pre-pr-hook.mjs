/**
 * Claude Code PreToolUse hook (.claude/settings.json). Before Claude opens a pull request
 * (`gh pr create`, or a GitHub tool that creates one), it runs CI's checks locally. If
 * any fail, the person is asked to confirm, with the failing checks listed; if all pass,
 * the call goes ahead as usual. Other AI tools follow the same rule from AGENTS.md.
 */
import { readFileSync } from "node:fs";

import { baseOfCall, failureReport, runChecks } from "./check-before-pr.mjs";

let input;
try {
  input = JSON.parse(readFileSync(0, "utf8"));
} catch {
  process.exit(0);
}
const base = baseOfCall(input);
if (base) {
  const report = failureReport(runChecks(base, { quiet: true }), base);
  if (report) {
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: "ask",
          permissionDecisionReason: report,
        },
      }),
    );
  }
}
