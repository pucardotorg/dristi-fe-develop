/**
 * Runs CI's checks locally before a pull request is opened, so a failure shows up in the
 * session instead of on the PR.
 *
 *   npm run check:pr                       PR into main
 *   npm run check:pr -- --base fe-design   PR into fe-design
 *
 * It runs every check (it does not stop at the first failure) and ends with a summary.
 * The production build is left to CI: it writes the same .next folder as a running dev
 * server. The .claude PreToolUse hook (scripts/claude-pre-pr-hook.mjs) runs this before
 * `gh pr create` and asks the person to confirm when something fails.
 */
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

/** CI's steps (ci.yml and data-rules.yml), minus install and the build. */
export function prChecks(base) {
  const baseRef = `origin/${base}`;
  return [
    { name: "Format check", script: "format:check" },
    { name: "Lint", script: "lint" },
    { name: "Type check", script: "typecheck" },
    { name: "Unit tests", script: "test:app" },
    { name: "Agent rails", script: "check:rails" },
    { name: "Script tests", script: "test:rails" },
    { name: "Lint exceptions only shrink", script: "check:lint-exceptions", args: [baseRef] },
    { name: "Data moves", script: "check:data-moves", args: [baseRef] },
  ];
}

/** The base branch named in a `gh pr create` command, or null if it isn't one. */
export function prCreateBase(command) {
  if (typeof command !== "string") return null;
  // Any segment of a compound command (`git push && gh pr create …`).
  for (const segment of command.split(/&&|\|\||;|\n/)) {
    const words = segment.trim().split(/\s+/);
    const gh = words.findIndex((word, i) => word === "gh" && words[i + 1] === "pr");
    if (gh === -1 || words[gh + 2] !== "create") continue;
    const rest = words.slice(gh + 3);
    for (let i = 0; i < rest.length; i++) {
      const word = rest[i];
      if ((word === "--base" || word === "-B") && rest[i + 1]) return unquote(rest[i + 1]);
      if (word.startsWith("--base=")) return unquote(word.slice("--base=".length));
    }
    return "main";
  }
  return null;
}

/** The PR's base branch if a Claude Code tool call opens a PR, else null. */
export function baseOfCall(input) {
  const tool = input?.tool_name ?? "";
  const params = input?.tool_input ?? {};
  if (tool === "Bash") return prCreateBase(params.command);
  if (/create_pull_request/i.test(tool)) {
    return typeof params.base === "string" && params.base ? params.base : "main";
  }
  return null;
}

const unquote = (value) => value.replace(/^["']|["']$/g, "");

/** What failed: the test runner's "not ok" lines (its summary hides them), then the end. */
export function tail(text, lines = 15) {
  const all = text.trimEnd().split("\n");
  const failedTests = all.filter((line) => /^\s*not ok\b/.test(line)).slice(0, 10);
  return [...failedTests, ...all.slice(-lines)].join("\n");
}

/** One paragraph per failing check, for the person deciding whether to go ahead. */
export function failureReport(results, base) {
  const failed = results.filter((result) => !result.ok);
  if (!failed.length) return "";
  return [
    `${failed.length} of ${results.length} CI checks fail locally for a PR into ${base}: ${failed
      .map((result) => result.name)
      .join(", ")}.`,
    "CI will fail on this PR the same way. Fix them first, or confirm to open it anyway.",
    ...failed.map(
      (result) => `\n--- ${result.name} (npm run ${result.script}) ---\n${result.tail}`,
    ),
  ].join("\n");
}

/** Fetches the base so the data checks compare with its latest state; offline is fine. */
function fetchBase(base) {
  spawnSync("git", ["fetch", "--quiet", "--no-tags", "origin", base], { cwd: ROOT });
}

/** Runs every check; `quiet` captures output instead of streaming it. */
export function runChecks(base, { quiet = false } = {}) {
  fetchBase(base);
  const npmPath = process.env.npm_execpath;
  return prChecks(base).map((check) => {
    if (!quiet) console.log(`\n▶ ${check.name}`);
    const args = ["run", check.script, ...(check.args ? ["--", ...check.args] : [])];
    const result = spawnSync(
      npmPath ? process.execPath : "npm",
      npmPath ? [npmPath, ...args] : args,
      {
        cwd: ROOT,
        encoding: "utf8",
        stdio: quiet ? "pipe" : "inherit",
        maxBuffer: 64 * 1024 * 1024,
      },
    );
    return {
      ...check,
      ok: !result.error && result.status === 0,
      tail: tail(`${result.stdout ?? ""}${result.stderr ?? ""}${result.error?.message ?? ""}`),
    };
  });
}

const isCli = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isCli) {
  const flag = process.argv.indexOf("--base");
  const base = flag !== -1 && process.argv[flag + 1] ? process.argv[flag + 1] : "main";
  const results = runChecks(base);
  console.log("\nBefore opening a PR into " + base + ":");
  for (const result of results) console.log(`  ${result.ok ? "✓" : "✗"} ${result.name}`);
  console.log("  · Build: runs in CI only (it shares .next with a running dev server)");
  const failed = results.filter((result) => !result.ok);
  if (failed.length) {
    console.log(`\n${failed.length} check(s) fail: CI will fail on this PR the same way.`);
    process.exit(1);
  }
}
