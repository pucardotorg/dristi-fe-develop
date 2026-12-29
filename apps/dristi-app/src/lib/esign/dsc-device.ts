/**
 * What this device and browser say about reaching the DSC signing app, before and while
 * the browser asks it to sign: a phone never can, and Chrome asks the person first whether
 * a website may talk to an app on this computer.
 */

import { isLocalHost } from "./esign-flow";

/** What `navigator` says, as far as telling a phone or tablet from a computer needs. */
export type DeviceHints = { userAgent: string; maxTouchPoints: number };

/**
 * A phone or a tablet, which the signing app does not run on. An iPad calls itself a Mac,
 * so a "Mac" with a touch screen is one: no Mac has one.
 */
export function isHandheld({ userAgent, maxTouchPoints }: DeviceHints): boolean {
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(userAgent)) return true;
  return /Macintosh/i.test(userAgent) && maxTouchPoints > 1;
}

/**
 * Whether the browser lets this site talk to an app on this computer. `unknown` where the
 * browser has no such permission, or will not say.
 */
export type LocalAppAccess = "granted" | "prompt" | "denied" | "unknown";

/** The permission's name, newest first: Chrome renamed it. */
const PERMISSION_NAMES = ["loopback-network", "local-network-access"];

export type LocalAppPermission = {
  access: LocalAppAccess;
  /** Settles once the person answers the browser's question. Never, if none is asked. */
  answered: Promise<void>;
};

const NOT_ASKED: LocalAppPermission = { access: "unknown", answered: new Promise(() => {}) };

type Permissions = Pick<globalThis.Permissions, "query">;

/**
 * Read that permission. A page served from this computer itself is never asked, so the
 * answer there would only mislead. Chrome's permission is documented at
 * https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access
 */
export async function readLocalAppPermission(
  permissions: Permissions | undefined = globalThis.navigator?.permissions,
  page: string = globalThis.location?.href ?? "",
): Promise<LocalAppPermission> {
  if (!permissions || (URL.canParse(page) && isLocalHost(new URL(page)))) return NOT_ASKED;
  for (const name of PERMISSION_NAMES) {
    try {
      // The name is newer than TypeScript's list; a browser without it rejects the query.
      const status = await permissions.query({ name: name as PermissionName });
      return {
        access: status.state,
        answered: new Promise((resolve) => {
          status.addEventListener("change", () => resolve(), { once: true });
        }),
      };
    } catch {
      // Not a permission this browser knows by that name.
    }
  }
  return NOT_ASKED;
}

/** The signing app did not answer in time. It may still have signed. */
export class DscTimeoutError extends Error {
  constructor() {
    super("The DSC signing app did not answer in time.");
    this.name = "DscTimeoutError";
  }
}

/** How long the signing app gets to answer (developer notes, 2026-12-29). */
export const DSC_ANSWER_LIMIT_MS = 60_000;

/**
 * Give a request to the signing app a time limit: it is cancelled, and the call rejects
 * with `DscTimeoutError`, `ms` after `from` settles. `from` is when the clock starts: the
 * browser's own question can stay open for as long as the person reads it.
 */
export async function withTimeLimit<T>(
  ask: (signal: AbortSignal) => Promise<T>,
  ms: number,
  from: Promise<void> = Promise.resolve(),
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let over = false;
  const late = new Promise<never>((_, reject) => {
    void from.then(() => {
      if (over) return;
      timer = setTimeout(() => {
        const error = new DscTimeoutError();
        reject(error);
        controller.abort(error);
      }, ms);
    });
  });
  try {
    return await Promise.race([ask(controller.signal), late]);
  } finally {
    over = true;
    clearTimeout(timer);
  }
}
