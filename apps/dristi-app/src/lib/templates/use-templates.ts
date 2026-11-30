"use client";

import * as React from "react";

import {
  readTemplates,
  serverTemplates,
  subscribeToTemplates,
  type TemplatesSnapshot,
} from "./store";

/** Every template the signed-in person has, with whether they have loaded. */
export function useTemplates(): TemplatesSnapshot {
  return React.useSyncExternalStore(subscribeToTemplates, readTemplates, serverTemplates);
}
