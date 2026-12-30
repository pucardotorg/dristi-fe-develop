/**
 * The signed-in account's Settings, shared by every Settings section on the page.
 *
 * Loaded through the feature's repository (`data/`), held in memory, and written back in
 * the background after each change, so the sections keep reading and changing them
 * synchronously. Read it through
 * `components/citizen-settings/use-citizen-account-settings.ts`. Other tabs do not need
 * to follow a change live: each tab loads the account's Settings when Settings opens.
 */

import { IS_SANDBOX, isNotIntegratedError } from "@/lib/data/source";

import { EMPTY_CITIZEN_ACCOUNT_SETTINGS } from "./account";
import { getRepository } from "./data";
import type { CitizenAccountSettings } from "./types";

/** Where the Settings are: loading, in hand, failed to load, or not on the backend yet. */
export type CitizenSettingsLoad = "loading" | "ready" | "load-failed" | "not-connected";

export type CitizenSettingsSnapshot = Readonly<{
  /** Whose Settings these are (`viewAs`); null before the first load. */
  account: string | null;
  load: CitizenSettingsLoad;
  settings: CitizenAccountSettings;
  /** The last change was not saved; it stays on screen until a save goes through. */
  saveFailed: boolean;
}>;

const INITIAL: CitizenSettingsSnapshot = Object.freeze({
  account: null,
  load: "loading",
  settings: EMPTY_CITIZEN_ACCOUNT_SETTINGS,
  saveFailed: false,
});

let snapshot = INITIAL;
/* Bumped by every load, so an answer for an account no longer shown is dropped. */
let generation = 0;
/* One call at a time, in order: switching account between two saves can't misfile one. */
let queue: Promise<void> = Promise.resolve();
const listeners = new Set<() => void>();

function publish(next: CitizenSettingsSnapshot): void {
  snapshot = next;
  for (const listener of listeners) listener();
}

function enqueue(task: () => Promise<void>): void {
  queue = queue.then(task, task);
}

export function subscribeToCitizenSettings(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The Settings as they stand. The same object until something changes. */
export function readCitizenSettings(): CitizenSettingsSnapshot {
  return snapshot;
}

export function serverCitizenSettings(): CitizenSettingsSnapshot {
  return INITIAL;
}

/** Load an account's Settings, unless they are already loaded or loading. */
export function loadCitizenSettings(account: string, again = false): void {
  if (!again && snapshot.account === account) return;
  const run = ++generation;
  publish({ ...INITIAL, account });
  enqueue(async () => {
    try {
      const repository = getRepository();
      if (IS_SANDBOX) await repository.viewAs(account);
      const settings = await repository.getSettings();
      if (run === generation) publish({ account, load: "ready", settings, saveFailed: false });
    } catch (error) {
      if (run !== generation) return;
      const notConnected = isNotIntegratedError(error);
      if (notConnected) console.warn(error.message);
      publish({ ...INITIAL, account, load: notConnected ? "not-connected" : "load-failed" });
    }
  });
}

/** Try loading the shown account's Settings again, after a failed load. */
export function reloadCitizenSettings(): void {
  if (snapshot.account !== null) loadCitizenSettings(snapshot.account, true);
}

function save(settings: CitizenAccountSettings): void {
  const run = generation;
  enqueue(async () => {
    try {
      await getRepository().saveSettings(settings);
      if (run === generation && snapshot.saveFailed && snapshot.settings === settings) {
        publish({ ...snapshot, saveFailed: false });
      }
    } catch {
      if (run === generation) publish({ ...snapshot, saveFailed: true });
    }
  });
}

/** Change the shown account's Settings now, and save them in the background. */
export function updateCitizenSettings(
  change: (settings: CitizenAccountSettings) => CitizenAccountSettings,
): void {
  if (snapshot.load !== "ready") return;
  const before = snapshot.settings;
  const after = change(before);
  if (after === before) return;
  publish({ ...snapshot, settings: after });
  save(after);
}

/** Save the Settings on screen again, after a save failed. */
export function retryCitizenSettingsSave(): void {
  if (snapshot.load === "ready") save(snapshot.settings);
}
