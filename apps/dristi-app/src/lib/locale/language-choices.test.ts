import assert from "node:assert/strict";
import { test } from "node:test";

import { LANGUAGE_CHOICES, SECOND_LANGUAGES } from "../locale-config";

test("Settings offers English first, then every second language the top bar offers", () => {
  assert.deepEqual(LANGUAGE_CHOICES, ["en", ...SECOND_LANGUAGES]);
  assert.equal(new Set(LANGUAGE_CHOICES).size, LANGUAGE_CHOICES.length);
});
