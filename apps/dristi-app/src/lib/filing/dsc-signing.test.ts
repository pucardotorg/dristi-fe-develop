import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ApiError } from "@/lib/api";
import { DscAgentError } from "@/lib/esign/dsc-agent";

import { clockTime, dscScreenFor, nextMinute } from "./dsc-signing";

const http = (status: number, code?: string) =>
  new ApiError({ kind: "http", status, message: "", code });
const agentSaid = (message: string) => new DscAgentError({ kind: "failed", message });

/** The screen by its name alone: "app", "verify", or null for none of its own. */
function screenOf(error: unknown): string | null {
  const screen = dscScreenFor(error);
  if (!screen) return null;
  return screen.kind === "notice" ? screen.notice : screen.outcome;
}

describe("dscScreenFor", () => {
  it("reads the signing app's own failures", () => {
    assert.equal(screenOf(new DscAgentError({ kind: "unreachable" })), "app");
    assert.equal(screenOf(agentSaid("No DSC token detected")), "token");
    assert.equal(screenOf(agentSaid("Wrong PIN")), "verify");
    assert.equal(screenOf(agentSaid("")), "verify");
  });

  it("says DSC signing is off only when the backend says so", () => {
    assert.equal(screenOf(http(400, "E03028")), "off");
    assert.equal(screenOf(http(503, "E03026")), "off");
    assert.equal(screenOf(http(503, "E03008")), "off");
  });

  it("leaves a server that is down, or gave no answer, to the words every way to sign uses", () => {
    for (const status of [502, 503, 504]) assert.equal(screenOf(http(status)), null);
    assert.equal(screenOf(http(502, "upstream_unreachable")), null);
    assert.equal(screenOf(new ApiError({ kind: "network", message: "" })), null);
    assert.equal(screenOf(new ApiError({ kind: "timeout", message: "" })), null);
  });

  it("tells a refused certificate, an unusable signature and an old copy apart", () => {
    assert.equal(screenOf(http(403, "E03032")), "cert");
    for (const code of ["E03029", "E03030", "E03031", "E03014", "E03016"]) {
      assert.equal(screenOf(http(400, code)), "verify", code);
    }
    assert.equal(screenOf(http(400, "E07038")), "changed");
  });

  it("has nothing of its own for anything else", () => {
    assert.equal(screenOf(new DscAgentError({ kind: "bad-address" })), null);
    assert.equal(screenOf(http(409, "E03011")), null);
    assert.equal(screenOf(http(403, "E03005")), null);
    assert.equal(screenOf(http(403, "E00102")), null);
    assert.equal(screenOf(http(401)), null);
    assert.equal(screenOf(http(500)), null);
    assert.equal(screenOf(new Error("x")), null);
  });
});

it("never names a time that has already come", () => {
  const at = (time: string) => nextMinute(new Date(time)).toISOString();
  assert.equal(at("2026-12-29T10:32:01Z"), "2026-12-29T10:33:00.000Z");
  assert.equal(at("2026-12-29T10:32:00Z"), "2026-12-29T10:32:00.000Z");
});

it("the time is said the way each language says it", () => {
  const at = (hour: number) => new Date(2026, 11, 29, hour, 52);
  assert.match(clockTime(at(16), "en"), /^4:52\s?pm$/i);
  assert.equal(clockTime(at(16), "hi"), "शाम 4:52");
  assert.equal(clockTime(at(9), "hi"), "सुबह 9:52");
});
