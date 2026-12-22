"use client";

import * as React from "react";

/*
 * The platform is only knowable in the browser and the server has to render something,
 * so the server and the first client paint agree on "⌘" and then hand over —
 * `useSyncExternalStore` rather than a state write in an effect, which re-renders every
 * mount for a value that cannot change (`react-hooks/set-state-in-effect`). The platform
 * does not change under a live page, so `subscribe` is a no-op.
 */
const KEEP = () => () => {};

function readModifier(): string {
  return navigator.userAgent.includes("Mac") ? "⌘" : "Ctrl";
}

function serverModifier(): string {
  return "⌘";
}

/** The key printed for a shortcut's modifier: ⌘ on a Mac, Ctrl everywhere else. */
export function useModifierKey(): string {
  return React.useSyncExternalStore(KEEP, readModifier, serverModifier);
}
