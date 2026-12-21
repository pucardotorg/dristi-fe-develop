/**
 * The settings sandbox: answers the contract from IndexedDB in this browser. Design
 * owns this file.
 *
 * Behave like a server: every method is async, checks its input the way the backend
 * will, and can fail. Nothing is stored yet: the bar ID is a fixed demo document, and
 * which account sees it follows the sandbox sign-in (`lib/auth/sandbox.ts`).
 */

import { deleteDB, openDB, type IDBPDatabase } from "idb";

import { getAuthService } from "@/lib/auth";

import type { RegistrationDocument } from "../types";
import type { SettingsRepository } from "./repository";

/** The sandbox's bar ID: the specimen card the registration approvals demo shows too. */
const DEMO_BAR_ID: RegistrationDocument = {
  url: "/demo/bar-id-card-specimen.svg",
  contentType: "image/svg+xml",
  filename: "bar-council-id.svg",
};

const DB_NAME = "dristi-settings";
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

export class IndexedDbSettingsRepository implements SettingsRepository {
  async getRegistrationDocument(): Promise<RegistrationDocument | null> {
    // Like the backend: only an advocate's or clerk's registration carries a bar ID. The
    // sandbox's sign-in is in memory and gone after a reload; Settings asks only for an
    // advocate or clerk, so without it the demo card is the answer.
    const role = await getAuthService()
      .getCurrentAccount()
      .then((account) => account.role)
      .catch(() => null);
    return role === "LITIGANT" || role === "POWER_OF_ATTORNEY" ? null : DEMO_BAR_ID;
  }

  async clear(): Promise<void> {
    const database = await db();
    const stores = [...database.objectStoreNames];
    if (stores.length === 0) return;
    const tx = database.transaction(stores, "readwrite");
    await Promise.all([...stores.map((store) => tx.objectStore(store).clear()), tx.done]);
  }
}
