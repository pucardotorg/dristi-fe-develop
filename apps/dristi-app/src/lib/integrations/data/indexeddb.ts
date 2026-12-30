/**
 * The integrations sandbox: answers the contract from IndexedDB in this browser. Design
 * owns this file.
 *
 * Behave like a server: every method is async, checks its input the way the backend
 * will, and can fail. The status list is a fixed sample, matching the Kerala Services
 * Status dashboard as shown on 25 Nov 2026 (Email down); nothing is stored yet.
 */

import { deleteDB, openDB, type IDBPDatabase } from "idb";

import type { IntegrationStatus } from "../status";
import type { IntegrationsRepository } from "./repository";

const CHECKED_AT = "2026-11-25T01:00:00+05:30";

const SAMPLE: readonly IntegrationStatus[] = [
  { id: "email", state: "down", checkedAt: CHECKED_AT },
  { id: "e-payment", state: "operational", checkedAt: CHECKED_AT },
  { id: "e-sign", state: "operational", checkedAt: CHECKED_AT },
  { id: "icops", state: "operational", checkedAt: CHECKED_AT },
  { id: "sms", state: "operational", checkedAt: CHECKED_AT },
];

const DB_NAME = "dristi-integrations";
// Raise this when you add a store, and create stores only if they're missing, so a
// browser on an older version upgrades cleanly. A browser on a newer version (from
// another branch) is reset, below.
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase> | null = null;

function openDatabase(): Promise<IDBPDatabase> {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade() {
      // Create stores here, e.g. if (!database.objectStoreNames.contains("items"))
      // database.createObjectStore("items", { keyPath: "id" }). Add a DBSchema type
      // with the first store (npm run new:data -- <feature> --record <Type> shows one).
    },
    blocking() {
      // Another tab is opening a newer version: let go, so it isn't left waiting.
      void dbPromise?.then((database) => database.close());
      dbPromise = null;
    },
  });
}

async function openOrReset(): Promise<IDBPDatabase> {
  try {
    return await openDatabase();
  } catch (error) {
    // This browser has a newer version, left by another branch. It holds only demo
    // data, so start it over instead of failing every call.
    if (!(error instanceof DOMException && error.name === "VersionError")) throw error;
    await deleteDB(DB_NAME);
    return openDatabase();
  }
}

function db(): Promise<IDBPDatabase> {
  dbPromise ??= openOrReset().catch((error: unknown) => {
    dbPromise = null; // let the next call try again
    throw error;
  });
  return dbPromise;
}

export class IndexedDbIntegrationsRepository implements IntegrationsRepository {
  async listStatus(): Promise<IntegrationStatus[]> {
    return SAMPLE.map((item) => ({ ...item }));
  }

  async clear(): Promise<void> {
    const database = await db();
    const stores = [...database.objectStoreNames];
    if (stores.length === 0) return;
    const tx = database.transaction(stores, "readwrite");
    await Promise.all([...stores.map((store) => tx.objectStore(store).clear()), tx.done]);
  }
}
