import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isHandheld } from "./dsc-device";

const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15";

describe("isHandheld", () => {
  it("tells phones and tablets from computers", () => {
    const phone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148";
    const android = "Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/140 Mobile Safari/537.36";
    const tablet = "Mozilla/5.0 (Linux; Android 15; SM-X710) Chrome/140 Safari/537.36";
    const windows = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140 Safari/537.36";
    assert.equal(isHandheld({ userAgent: phone, maxTouchPoints: 5 }), true);
    assert.equal(isHandheld({ userAgent: android, maxTouchPoints: 5 }), true);
    assert.equal(isHandheld({ userAgent: tablet, maxTouchPoints: 5 }), true);
    assert.equal(isHandheld({ userAgent: MAC, maxTouchPoints: 0 }), false);
    // A Windows laptop with a touch screen still runs the signing app.
    assert.equal(isHandheld({ userAgent: windows, maxTouchPoints: 10 }), false);
  });

  it("knows an iPad that calls itself a Mac", () => {
    assert.equal(isHandheld({ userAgent: MAC, maxTouchPoints: 5 }), true);
  });
});
