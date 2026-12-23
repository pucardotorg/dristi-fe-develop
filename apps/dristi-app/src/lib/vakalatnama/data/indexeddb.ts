/**
 * The vakalatnama sandbox: answers the contract from IndexedDB in this browser. Design
 * owns this file.
 *
 * Behave like a server: every method is async, checks its input the way the backend
 * will, and can fail. Data saved here survives a page reload; if this sandbox should
 * reseed or reset on reload instead, say so here (see `lib/tasks/data/indexeddb.ts`).
 */

import { deleteDB, openDB, type DBSchema, type IDBPDatabase } from "idb";

import { LITIGANT_CASES } from "../fixtures";
import type { FiledCase } from "../registries";
import type { Vakalatnama } from "../types";
import type { VakalatnamaRepository } from "./repository";

interface Schema extends DBSchema {
  vakalatnamas: { key: string; value: Vakalatnama };
}

const DB_NAME = "dristi-vakalatnama";
// Raise this when you add a store, and create stores only if they're missing, so a
// browser on an older version upgrades cleanly. A browser on a newer version (from
// another branch) is reset, below.
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<Schema>> | null = null;

function openDatabase(): Promise<IDBPDatabase<Schema>> {
  return openDB<Schema>(DB_NAME, DB_VERSION, {
    upgrade(database) {
      if (!database.objectStoreNames.contains("vakalatnamas")) {
        database.createObjectStore("vakalatnamas", { keyPath: "id" });
      }
    },
    blocking() {
      // Another tab is opening a newer version: let go, so it isn't left waiting.
      void dbPromise?.then((database) => database.close());
      dbPromise = null;
    },
  });
}

async function openOrReset(): Promise<IDBPDatabase<Schema>> {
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

function db(): Promise<IDBPDatabase<Schema>> {
  dbPromise ??= openOrReset().catch((error: unknown) => {
    dbPromise = null; // let the next call try again
    throw error;
  });
  return dbPromise;
}

export class IndexedDbVakalatnamaRepository implements VakalatnamaRepository {
  async listVakalatnamas(): Promise<Vakalatnama[]> {
    return (await db()).getAll("vakalatnamas");
  }

  async putVakalatnama(record: Vakalatnama): Promise<Vakalatnama> {
    if (!record.id) throw new Error("A vakalatnama needs an id.");
    await (await db()).put("vakalatnamas", record);
    return record;
  }

  async deleteVakalatnama(id: string): Promise<void> {
    await (await db()).delete("vakalatnamas", id);
  }

  async listFiledCases(): Promise<FiledCase[]> {
    return LITIGANT_CASES;
  }

  async clear(): Promise<void> {
    await (await db()).clear("vakalatnamas");
  }
}
