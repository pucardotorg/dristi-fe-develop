import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import {
  ROOT,
  baseOfCall,
  failureReport,
  prChecks,
  prCreateBase,
  tail,
} from "./check-before-pr.mjs";

describe("check-before-pr", () => {
  it("finds the base of a gh pr create command", () => {
    assert.equal(prCreateBase("gh pr create --title x"), "main");
    assert.equal(prCreateBase("gh pr create --base fe-design --title x"), "fe-design");
    assert.equal(prCreateBase("gh pr create -B fe-design"), "fe-design");
    assert.equal(prCreateBase("gh pr create --base='fe-design'"), "fe-design");
    assert.equal(
      prCreateBase('git push -u origin HEAD && gh pr create --base "fe-design"'),
      "fe-design",
    );
  });

  it("ignores commands that don't open a PR", () => {
    assert.equal(prCreateBase("gh pr view 12"), null);
    assert.equal(prCreateBase("gh pr list --base main"), null);
    assert.equal(prCreateBase("echo gh pr"), null);
    assert.equal(prCreateBase(undefined), null);
  });

  it("reads Claude tool calls", () => {
    assert.equal(
      baseOfCall({ tool_name: "Bash", tool_input: { command: "gh pr create" } }),
      "main",
    );
    assert.equal(baseOfCall({ tool_name: "Bash", tool_input: { command: "npm test" } }), null);
    assert.equal(
      baseOfCall({
        tool_name: "mcp__github__create_pull_request",
        tool_input: { base: "fe-design" },
      }),
      "fe-design",
    );
    assert.equal(baseOfCall({ tool_name: "Edit", tool_input: {} }), null);
  });

  it("reports only failing checks, and nothing when all pass", () => {
    const pass = { name: "Lint", script: "lint", ok: true, tail: "" };
    const fail = { name: "Type check", script: "typecheck", ok: false, tail: "error TS2322" };
    assert.equal(failureReport([pass], "main"), "");
    const report = failureReport([pass, fail], "fe-design");
    assert.match(report, /1 of 2 CI checks fail locally for a PR into fe-design: Type check\./);
    assert.match(report, /error TS2322/);
    assert.doesNotMatch(report, /--- Lint/);
  });

  it("keeps failing test names that the summary would hide", () => {
    const output = ["ok 1 - a", "    not ok 2 - b breaks", ...Array(20).fill("x"), "# fail 1"].join(
      "\n",
    );
    assert.match(tail(output), /not ok 2 - b breaks/);
    assert.match(tail(output), /# fail 1$/);
  });

  it("runs every script CI runs, except install and build", () => {
    const ci = readFileSync(join(ROOT, ".github/workflows/ci.yml"), "utf8");
    const dataRules = readFileSync(join(ROOT, ".github/workflows/data-rules.yml"), "utf8");
    const inCi = [...`${ci}\n${dataRules}`.matchAll(/run: npm run ([\w:-]+)/g)].map((m) => m[1]);
    const local = prChecks("main").map((check) => check.script);
    assert.deepEqual(inCi.filter((script) => script !== "build").sort(), [...local].sort());
  });
});
