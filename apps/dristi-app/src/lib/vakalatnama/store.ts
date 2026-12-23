"use client";

/**
 * The vakalatnamas this person can see, for the screens: read and changed synchronously,
 * loaded from and saved to the feature's repository (`data/`) by `create-store.ts`.
 */

import * as React from "react";

import { createVakStore, type VakLoad } from "./create-store";
import { getRepository } from "./data";
import { blankVak } from "./registries";
import type { CreatorRole, Vakalatnama } from "./types";

const store = createVakStore(getRepository);

function useVakSnapshot() {
  return React.useSyncExternalStore(store.subscribe, store.read, store.readServer);
}

/** Every vakalatnama this person can see, newest first. Empty until they load. */
export function useVakList(): readonly Vakalatnama[] {
  return useVakSnapshot().list;
}

/** One vakalatnama by id (undefined while loading or if unknown). */
export function useVak(id: string): Vakalatnama | undefined {
  return useVakSnapshot().list.find((vak) => vak.id === id);
}

/** Where the vakalatnamas are, and whether the last change was saved. */
export function useVakLoad(): { load: VakLoad; saveFailed: boolean } {
  const { load, saveFailed } = useVakSnapshot();
  return { load, saveFailed };
}

/** Load again, after a failed load. */
export const reloadVaks = store.load;

/** Save again, after a failed save. */
export const retryVakSave = store.retrySave;

export function createVak(creatorRole: CreatorRole): string {
  const vak = blankVak(creatorRole);
  store.put(vak);
  return vak.id;
}

export function updateVak(
  id: string,
  patch: Partial<Vakalatnama> | ((prev: Vakalatnama) => Vakalatnama),
): void {
  store.update(id, (prev) => (typeof patch === "function" ? patch(prev) : { ...prev, ...patch }));
}

export function discardVak(id: string): void {
  store.remove(id);
}
