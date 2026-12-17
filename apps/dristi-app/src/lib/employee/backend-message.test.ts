import assert from "node:assert/strict";
import { test } from "node:test";

import { ApiError } from "@/lib/api";

import { backendMessage } from "./backend-message";

const http = (status: number, extra: Partial<ConstructorParameters<typeof ApiError>[0]> = {}) =>
  new ApiError({ kind: "http", status, message: "Cheque date is required.", ...extra });

test("a 4xx with a code or detail shows the backend's own message", () => {
  assert.equal(backendMessage(http(400, { code: "E09002" })), "Cheque date is required.");
  assert.equal(
    backendMessage(http(409, { body: { detail: "Already decided." } })),
    "Cheque date is required.",
  );
  assert.equal(
    backendMessage(http(400, { fieldErrors: { note: ["Too long."] } })),
    "Cheque date is required.",
  );
});

test("a 4xx with an empty body keeps the screen's own sentence", () => {
  assert.equal(backendMessage(http(400)), null);
});

test("5xx, network and plain errors are not the person's to fix", () => {
  assert.equal(backendMessage(http(500, { code: "E1" })), null);
  assert.equal(backendMessage(new ApiError({ kind: "network", message: "x" })), null);
  assert.equal(backendMessage(new Error("x")), null);
});
