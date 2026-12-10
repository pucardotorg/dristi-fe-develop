import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { FLAGS, FLAGS_OFF, isOn, resolveFlags } from "./flags";

describe("isOn", () => {
  it("reads true in any case, as .env.example and the release notes write it", () => {
    assert.equal(isOn("true"), true);
    assert.equal(isOn("True"), true);
    assert.equal(isOn("TRUE"), true);
    assert.equal(isOn(" true "), true);
  });

  it("reads anything else as off", () => {
    assert.equal(isOn(undefined), false);
    assert.equal(isOn(""), false);
    assert.equal(isOn("false"), false);
    assert.equal(isOn("False"), false);
    assert.equal(isOn("1"), false);
    assert.equal(isOn("yes"), false);
  });
});

describe("resolveFlags", () => {
  it("turns every alpha-release flag on when FF_ALPHA_RELEASE is true", () => {
    const flags = resolveFlags({ FF_ALPHA_RELEASE: "true" });
    assert.equal(flags.FF_BULK_EFILING, true);
  });

  it("turns them off when FF_ALPHA_RELEASE is false or unset", () => {
    assert.equal(resolveFlags({ FF_ALPHA_RELEASE: "false" }).FF_BULK_EFILING, false);
    assert.equal(resolveFlags({}).FF_BULK_EFILING, false);
  });

  it("answers every declared flag, and nothing else", () => {
    const flags = resolveFlags({ FF_ALPHA_RELEASE: "true" });
    assert.deepEqual(Object.keys(flags).sort(), Object.keys(FLAGS).sort());
  });
});

describe("FLAGS_OFF", () => {
  it("has every flag off", () => {
    assert.ok(Object.values(FLAGS_OFF).every((on) => on === false));
  });
});
