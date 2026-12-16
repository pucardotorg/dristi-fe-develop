/**
 * The signed-in court login's Settings, shared by every Settings section and the rail's
 * demo controls.
 *
 * Loaded through the feature's repository (`data/`), held in memory, and written back in
 * the background after each change, so the sections keep reading and changing them
 * synchronously. Read it through `components/employee/use-court-account-settings.ts`.
 * Other tabs do not need to follow a change live: each tab loads them when it opens.
 */

import { IS_SANDBOX, isNotIntegratedError } from "@/lib/data/source";

import {
  EMPTY_COURT_ACCOUNT_SETTINGS,
  type CourtAccountSettings,
} from "@/lib/employee/court-account-settings";

import { getRepository } from "./data";

/** Where the Settings are: loading, in hand, failed to load, or not on the backend yet. */
export type CourtSettingsLoad = "loading" | "ready" | "load-failed" | "not-connected";

export type CourtSettingsSnapshot = Readonly<{
  /** Whose Settings these are: the login's username (`viewAs`); null before the first load. */
  account: string | null;
  load: CourtSettingsLoad;
  settings: CourtAccountSettings;
  /** The last change was not saved; it stays on screen until a save goes through. */
  saveFailed: boolean;
}>;

const INITIAL: CourtSettingsSnapshot = Object.freeze({
  account: null,
  load: "loading",
  settings: EMPTY_COURT_ACCOUNT_SETTINGS,
  saveFailed: false,
});

let snapshot = INITIAL;
/* Bumped by every load, so an answer for an account no longer shown is dropped. */
let generation = 0;
/* One call at a time, in order: switching account between two saves can't misfile one. */
let queue: Promise<void> = Promise.resolve();
const listeners = new Set<() => void>();

function publish(next: CourtSettingsSnapshot): void {
  snapshot = next;
  for (const listener of listeners) listener();
}

function enqueue(task: () => Promise<void>): void {
  queue = queue.then(task, task);
}

export function subscribeToCourtSettings(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The Settings as they stand. The same object until something changes. */
export function readCourtSettings(): CourtSettingsSnapshot {
  return snapshot;
}

export function serverCourtSettings(): CourtSettingsSnapshot {
  return INITIAL;
}

/** Load an account's Settings, unless they are already loaded or loading. */
export function loadCourtSettings(account: string, again = false): void {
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
export function reloadCourtSettings(): void {
  if (snapshot.account !== null) loadCourtSettings(snapshot.account, true);
}

function save(settings: CourtAccountSettings): void {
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
export function updateCourtSettings(
  change: (settings: CourtAccountSettings) => CourtAccountSettings,
): void {
  if (snapshot.load !== "ready") return;
  const before = snapshot.settings;
  const after = change(before);
  if (after === before) return;
  publish({ ...snapshot, settings: after });
  save(after);
}

/** Save the Settings on screen again, after a save failed. */
export function retryCourtSettingsSave(): void {
  if (snapshot.load === "ready") save(snapshot.settings);
}
