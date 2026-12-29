import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DscTimeoutError, isHandheld, readLocalAppPermission, withTimeLimit } from "./dsc-device";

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

/** A permission as the browser keeps it, for the names this browser knows. */
function browser(known: Record<string, PermissionState>) {
  const status = new Map<string, EventTarget & { state: PermissionState }>();
  const permissions = {
    query: async ({ name }: { name: string }) => {
      if (!(name in known)) throw new TypeError(`no permission named ${name}`);
      const made = status.get(name) ?? Object.assign(new EventTarget(), { state: known[name] });
      status.set(name, made);
      return made as unknown as PermissionStatus; // only `state` and the event are read
    },
  };
  return { permissions, status };
}

const PAGE = "https://dristi.example/filings/1/sign";

describe("readLocalAppPermission", () => {
  it("reads the permission by either of its names", async () => {
    const now = browser({ "loopback-network": "denied" });
    assert.equal((await readLocalAppPermission(now.permissions, PAGE)).access, "denied");
    const before = browser({ "local-network-access": "granted" });
    assert.equal((await readLocalAppPermission(before.permissions, PAGE)).access, "granted");
  });

  it("does not guess where the browser can't say", async () => {
    assert.equal((await readLocalAppPermission(browser({}).permissions, PAGE)).access, "unknown");
    assert.equal((await readLocalAppPermission(undefined, PAGE)).access, "unknown");
  });

  it("ignores it on a page served from this computer, which is never asked", async () => {
    const { permissions } = browser({ "loopback-network": "prompt" });
    const read = await readLocalAppPermission(permissions, "http://localhost:3000/filings");
    assert.equal(read.access, "unknown");
  });

  it("settles once the person answers", async () => {
    const { permissions, status } = browser({ "loopback-network": "prompt" });
    const read = await readLocalAppPermission(permissions, PAGE);
    assert.equal(read.access, "prompt");
    status.get("loopback-network")?.dispatchEvent(new Event("change"));
    await read.answered;
  });
});

describe("withTimeLimit", () => {
  const never = (signal: AbortSignal) =>
    new Promise<string>((_, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    });

  it("answers what the app answered", async () => {
    assert.equal(await withTimeLimit(async () => "MIIB", 1000), "MIIB");
  });

  it("gives up, and cancels the request, when it never answers", async () => {
    let cancelled = false;
    const ask = (signal: AbortSignal) => {
      signal.addEventListener("abort", () => (cancelled = true));
      return never(signal);
    };
    await assert.rejects(withTimeLimit(ask, 5), DscTimeoutError);
    assert.equal(cancelled, true);
  });

  it("does not start the clock while the browser is still asking", async () => {
    let answer = () => {};
    const asked = new Promise<void>((resolve) => (answer = resolve));
    const slow = new Promise<string>((resolve) => setTimeout(() => resolve("MIIB"), 30));
    assert.equal(await withTimeLimit(() => slow, 5, asked), "MIIB");
    answer();
  });
});
