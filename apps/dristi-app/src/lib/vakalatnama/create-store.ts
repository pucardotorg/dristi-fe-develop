/**
 * The vakalatnamas held in memory for the screens that read them synchronously: loaded
 * once from the repository, and written back in the background after each change.
 *
 * A change shows at once and stays on screen if its save fails; `saveFailed` says so
 * until a save goes through. Other tabs are not told: each loads its own copy. Kept apart
 * from `store.ts` so tests can pass a repository in.
 */

import { isNotIntegratedError } from "@/lib/data/source";

import type { VakalatnamaRepository } from "./data/repository";
import type { Vakalatnama } from "./types";

/** Where the vakalatnamas are: loading, in hand, failed to load, or not on the backend yet. */
export type VakLoad = "loading" | "ready" | "load-failed" | "not-connected";

export type VakSnapshot = Readonly<{
  load: VakLoad;
  /** Newest change first. */
  list: readonly Vakalatnama[];
  /** The last change was not saved; it stays on screen until a save goes through. */
  saveFailed: boolean;
}>;

export type VakStore = {
  subscribe: (listener: () => void) => () => void;
  read: () => VakSnapshot;
  readServer: () => VakSnapshot;
  /** Load, or load again after a failure. */
  load: () => void;
  put: (vak: Vakalatnama) => void;
  update: (id: string, change: (vak: Vakalatnama) => Vakalatnama) => void;
  remove: (id: string) => void;
  /** Try the changes that were not saved again. */
  retrySave: () => void;
};

type VakRecords = Pick<
  VakalatnamaRepository,
  "listVakalatnamas" | "putVakalatnama" | "deleteVakalatnama"
>;

const INITIAL: VakSnapshot = Object.freeze({ load: "loading", list: [], saveFailed: false });

export function createVakStore(repository: () => VakRecords): VakStore {
  let snapshot = INITIAL;
  let started = false;
  let saving = false;
  const records = new Map<string, Vakalatnama>();
  /* Ids whose record here differs from the one saved: changed, or removed. */
  const unsaved = new Set<string>();
  /* Never brought back by a load that was already on its way. */
  const removed = new Set<string>();
  const listeners = new Set<() => void>();

  function publish(next: Partial<VakSnapshot>): void {
    const list = [...records.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    snapshot = { ...snapshot, list, ...next };
    for (const listener of listeners) listener();
  }

  async function saveAll(): Promise<void> {
    if (saving) return;
    saving = true;
    try {
      // One at a time, always the latest version, so quick typing can't save out of order.
      for (let [id] = unsaved; id !== undefined; [id] = unsaved) {
        const vak = records.get(id);
        if (vak) await repository().putVakalatnama(vak);
        else await repository().deleteVakalatnama(id);
        // Changed again while it was saving: leave it for the next round.
        if (records.get(id) === vak) unsaved.delete(id);
      }
      if (snapshot.saveFailed) publish({ saveFailed: false });
    } catch (error) {
      publish(isNotIntegratedError(error) ? { load: "not-connected" } : { saveFailed: true });
    } finally {
      saving = false;
    }
  }

  function changed(id: string): void {
    unsaved.add(id);
    publish({});
    void saveAll();
  }

  function load(): void {
    started = true;
    publish({ load: "loading" });
    // Called inside the chain, so a repository that throws is a failed load too.
    void Promise.resolve()
      .then(() => repository().listVakalatnamas())
      .then(
        (loaded) => {
          for (const vak of loaded) {
            // What was started or changed here meanwhile is newer than what was loaded.
            if (!records.has(vak.id) && !removed.has(vak.id)) records.set(vak.id, vak);
          }
          publish({ load: "ready" });
        },
        (error: unknown) => {
          publish({ load: isNotIntegratedError(error) ? "not-connected" : "load-failed" });
        },
      );
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      if (!started) load();
      return () => {
        listeners.delete(listener);
      };
    },
    read: () => snapshot,
    readServer: () => INITIAL,
    load,
    put(vak) {
      records.set(vak.id, vak);
      changed(vak.id);
    },
    update(id, change) {
      const before = records.get(id);
      if (!before) return;
      records.set(id, { ...change(before), updatedAt: new Date().toISOString() });
      changed(id);
    },
    remove(id) {
      if (!records.delete(id)) return;
      removed.add(id);
      changed(id);
    },
    retrySave: () => void saveAll(),
  };
}
