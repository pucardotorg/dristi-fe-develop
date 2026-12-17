import assert from "node:assert/strict";
import { test } from "node:test";

import { ApiError } from "@/lib/api";

import { isSessionGone } from "./session-expiry";

const http = (status: number) => new ApiError({ kind: "http", status, message: "x" });

test("401 and 403 from the backend mean the session is gone", () => {
  assert.equal(isSessionGone(http(401)), true);
  assert.equal(isSessionGone(http(403)), true);
});

test("other failures say nothing about the session", () => {
  assert.equal(isSessionGone(http(500)), false);
  assert.equal(isSessionGone(new ApiError({ kind: "network", message: "x" })), false);
  assert.equal(isSessionGone(new ApiError({ kind: "timeout", message: "x" })), false);
  assert.equal(isSessionGone(new Error("x")), false);
});
