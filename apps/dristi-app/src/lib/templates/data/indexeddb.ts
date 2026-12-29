/**
 * The templates sandbox: answers the contract from IndexedDB in this browser. Design
 * owns this file.
 *
 * Behave like a server: every method is async, checks its input the way the backend
 * will, and can fail. Data saved here survives a page reload. The first open in a
 * browser seeds the sample templates (`../samples.ts`) once; deleting them all leaves the
 * list empty rather than seeding again. Templates kept in `localStorage` by earlier
 * builds (order shortcuts, statement shortcuts, additional details formats) are not
 * carried over: the sandbox starts fresh.
 */

import { deleteDB, openDB, type DBSchema, type IDBPDatabase } from "idb";

import { sampleTemplates } from "../samples";
import type { Template } from "../types";
import type { TemplatesRepository } from "./repository";

interface Schema extends DBSchema {
  templates: { key: string; value: Template };
  /** One flag: whether this browser has been given the samples. */
  meta: { key: string; value: boolean };
}

const DB_NAME = "dristi-templates";
// Raise this when you add a store, and create stores only if they're missing, so a
// browser on an older version upgrades cleanly. A browser on a newer version (from
// another branch) is reset, below.
const DB_VERSION = 1;
/* Named for the set it gave: a new name gives a browser the new samples, over its old
   ones, and leaves the templates it made alone. */
const SEEDED = "seeded-by-case-type";

let dbPromise: Promise<IDBPDatabase<Schema>> | null = null;

function openDatabase(): Promise<IDBPDatabase<Schema>> {
  return openDB<Schema>(DB_NAME, DB_VERSION, {
    upgrade(database) {
      if (!database.objectStoreNames.contains("templates")) {
        database.createObjectStore("templates", { keyPath: "id" });
      }
      if (!database.objectStoreNames.contains("meta")) {
        database.createObjectStore("meta");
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

/** Gives this browser the samples the first time it asks, and never again. */
async function seeded(): Promise<IDBPDatabase<Schema>> {
  const database = await db();
  if (await database.get("meta", SEEDED)) return database;
  const tx = database.transaction(["templates", "meta"], "readwrite");
  for (const template of sampleTemplates()) await tx.objectStore("templates").put(template);
  await tx.objectStore("meta").put(true, SEEDED);
  await tx.done;
  return database;
}

function check(record: Template): void {
  if (!record.id) throw new Error("A template needs an id.");
  if (!record.name.trim()) throw new Error("A template needs a name.");
  if (!record.text.trim()) throw new Error("A template needs some text.");
  if (record.caseType === "all" && record.mappings && Object.keys(record.mappings).length) {
    throw new Error("A template for all case types cannot have variables.");
  }
}

export class IndexedDbTemplatesRepository implements TemplatesRepository {
  async listTemplates(): Promise<Template[]> {
    return (await seeded()).getAll("templates");
  }

  async putTemplate(record: Template): Promise<Template> {
    check(record);
    await (await seeded()).put("templates", record);
    return record;
  }

  async deleteTemplate(id: string): Promise<void> {
    await (await seeded()).delete("templates", id);
  }

  async clear(): Promise<void> {
    const database = await db();
    await database.clear("templates");
    await database.delete("meta", SEEDED);
  }
}
