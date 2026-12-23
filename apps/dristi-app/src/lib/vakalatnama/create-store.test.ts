import assert from "node:assert/strict";
import { test } from "node:test";

import { NotIntegratedError } from "@/lib/data/source";

import { createVakStore } from "./create-store";
import { blankVak } from "./registries";
import type { Vakalatnama } from "./types";

/** A repository over a map, whose next calls can be made to fail. */
function memory(saved: Vakalatnama[] = []) {
  const db = new Map(saved.map((vak) => [vak.id, vak]));
  const state: { fail: Error | null } = { fail: null };
  const answer = async () => {
    await new Promise((resolve) => setImmediate(resolve));
    if (state.fail) throw state.fail;
  };
  return {
    db,
    state,
    repository: () => ({
      listVakalatnamas: async () => {
        const found = [...db.values()];
        await answer();
        return found;
      },
      putVakalatnama: async (vak: Vakalatnama) => {
        await answer();
        db.set(vak.id, vak);
        return vak;
      },
      deleteVakalatnama: async (id: string) => {
        await answer();
        db.delete(id);
      },
    }),
  };
}

async function settle() {
  for (let i = 0; i < 20; i += 1) await new Promise((resolve) => setImmediate(resolve));
}

test("loads on the first subscriber, and says loading until then", async () => {
  const saved = blankVak("advocate");
  const store = createVakStore(memory([saved]).repository);
  assert.equal(store.read().load, "loading");
  store.subscribe(() => {});
  assert.equal(store.read().load, "loading");
  await settle();
  assert.equal(store.read().load, "ready");
  assert.deepEqual(store.read().list, [saved]);
});

test("a change shows at once, and the latest version is what gets saved", async () => {
  const { db, repository } = memory();
  const store = createVakStore(repository);
  const vak = blankVak("advocate");
  store.put(vak);
  for (const step of [1, 2, 3]) store.update(vak.id, (prev) => ({ ...prev, step }));
  assert.equal(store.read().list[0]?.step, 3);
  await settle();
  assert.equal(db.get(vak.id)?.step, 3);
});

test("a draft started before the load is kept beside the loaded ones", async () => {
  const saved = blankVak("advocate");
  const store = createVakStore(memory([saved]).repository);
  const started = blankVak("advocate");
  store.put(started);
  store.subscribe(() => {});
  await settle();
  assert.deepEqual(new Set(store.read().list.map((v) => v.id)), new Set([saved.id, started.id]));
});

test("a failed save keeps the change on screen, and trying again saves it", async () => {
  const { db, state, repository } = memory();
  const store = createVakStore(repository);
  store.subscribe(() => {});
  await settle();
  state.fail = new Error("offline");
  const vak = blankVak("litigant");
  store.put(vak);
  await settle();
  assert.equal(store.read().saveFailed, true);
  assert.equal(store.read().list.length, 1);
  assert.equal(db.size, 0);
  state.fail = null;
  store.retrySave();
  await settle();
  assert.equal(store.read().saveFailed, false);
  assert.equal(db.size, 1);
});

test("a discarded draft is deleted, and a load on its way does not bring it back", async () => {
  const saved = blankVak("advocate");
  const { db, repository } = memory([saved]);
  const store = createVakStore(repository);
  store.subscribe(() => {});
  await settle();
  store.load();
  store.remove(saved.id);
  await settle();
  assert.equal(store.read().list.length, 0);
  assert.equal(db.size, 0);
});

test("a failed load can be tried again; not connected is its own state", async () => {
  const { state, repository } = memory();
  const store = createVakStore(repository);
  state.fail = new Error("offline");
  store.subscribe(() => {});
  await settle();
  assert.equal(store.read().load, "load-failed");
  state.fail = null;
  store.load();
  await settle();
  assert.equal(store.read().load, "ready");
  state.fail = new NotIntegratedError("vakalatnama.listVakalatnamas");
  store.load();
  await settle();
  assert.equal(store.read().load, "not-connected");
});

test("a save the backend does not take yet reads as not connected, not as a failed save", async () => {
  const { state, repository } = memory();
  state.fail = new NotIntegratedError("vakalatnama.putVakalatnama");
  const store = createVakStore(repository);
  store.put(blankVak("advocate"));
  await settle();
  assert.equal(store.read().load, "not-connected");
  assert.equal(store.read().saveFailed, false);
});
