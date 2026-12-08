import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createApiClient } from "@/lib/api";
import { AuthError } from "@/lib/auth";

import { HttpCourtRolesRepository } from "./data/http";

const META = { timestamp: "2026-12-08T10:00:00+05:30", app_version: "abc", spec_version: "1.0" };

type Call = { url: string; method: string };

/** The court-roles repository over the real API client, answered by `respond`. */
function setup(respond: (call: Call) => Response) {
  const calls: Call[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const call = { url: String(input), method: init?.method ?? "GET" };
    calls.push(call);
    return respond(call);
  }) as typeof fetch;
  const client = createApiClient({ baseUrl: "/api/v1", fetchImpl, getCsrfToken: () => "tok" });
  return { repo: new HttpCourtRolesRepository(client), calls };
}

const COURT_ROLES = {
  establishments: [
    {
      id: "e1",
      name: "JMFC Kollam",
      actions: [],
      courtrooms: [{ id: "r1", name: "Court 1", roles: [], actions: ["SCRUTINY"] }],
    },
  ],
  meta: META,
};

function session(isEmployee: boolean | undefined) {
  return Response.json({
    user_id: "u1",
    registration_status: "COMPLETE",
    next: null,
    ...(isEmployee === undefined ? {} : { is_employee: isEmployee }),
    meta: META,
  });
}

describe("HttpCourtRolesRepository.signIn", () => {
  it("signs an employee in and reads their court access", async () => {
    const { repo, calls } = setup((call) => {
      if (call.url.endsWith("/sessions")) return session(true);
      if (call.url.endsWith("/court-roles/me")) return Response.json(COURT_ROLES);
      return Response.json({ name: "Biju B", meta: META });
    });
    const identity = await repo.signIn("9876543210", "a long secret");
    assert.equal(identity.name, "Biju B");
    assert.equal(identity.establishments[0]?.courtrooms[0]?.id, "r1");
    assert.ok(!calls.some((call) => call.method === "DELETE"));
  });

  it("refuses an account that is not an employee's, and ends its session", async () => {
    const { repo, calls } = setup((call) =>
      call.method === "DELETE" ? new Response(null, { status: 204 }) : session(false),
    );
    await assert.rejects(repo.signIn("9876543210", "a long secret"), (error: unknown) => {
      assert.ok(error instanceof AuthError);
      assert.equal(error.code, "not-employee");
      return true;
    });
    assert.deepEqual(
      calls.map((call) => [call.method, call.url]),
      [
        ["POST", "/api/v1/sessions"],
        ["DELETE", "/api/v1/sessions"],
      ],
    );
  });

  it("carries on when the backend does not send the flag (before spec 0042)", async () => {
    const { repo } = setup((call) => {
      if (call.url.endsWith("/sessions")) return session(undefined);
      if (call.url.endsWith("/court-roles/me")) return Response.json(COURT_ROLES);
      return Response.json({ name: "", meta: META });
    });
    const identity = await repo.signIn("9876543210", "a long secret");
    // No name on the account: the rail falls back to the number.
    assert.equal(identity.name, "9876543210");
  });
});
