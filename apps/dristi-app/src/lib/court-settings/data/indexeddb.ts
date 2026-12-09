/**
 * The court-settings sandbox: answers the contract from IndexedDB in this browser. Design
 * owns this file.
 *
 * Behave like a server: every method is async, checks its input the way the backend
 * will, and can fail. Each login's Settings are kept under its username (`viewAs`).
 * Data saved here survives a page reload. Settings kept in `localStorage` by earlier
 * builds of this branch are not carried over: the sandbox starts fresh.
 */

import { deleteDB, openDB, type DBSchema, type IDBPDatabase } from "idb";

import {
  EMPTY_COURT_ACCOUNT_SETTINGS,
  type CourtAccountSettings,
} from "@/lib/employee/court-account-settings";

import { parseCourtAccountSettings } from "../parse";
import type { CourtSettingsRepository } from "./repository";

interface CourtSettingsDb extends DBSchema {
  /** One record per court login, keyed by its username. */
  accounts: { key: string; value: CourtAccountSettings };
}

const DB_NAME = "dristi-court-settings";
// Raise this when you add a store, and create stores only if they're missing, so a
// browser on an older version upgrades cleanly. A browser on a newer version (from
// another branch) is reset, below.
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<CourtSettingsDb>> | null = null;

function openDatabase(): Promise<IDBPDatabase<CourtSettingsDb>> {
  return openDB<CourtSettingsDb>(DB_NAME, DB_VERSION, {
    upgrade(database) {
      if (!database.objectStoreNames.contains("accounts")) {
        database.createObjectStore("accounts");
      }
    },
    blocking() {
      // Another tab is opening a newer version: let go, so it isn't left waiting.
      void dbPromise?.then((database) => database.close());
      dbPromise = null;
    },
  });
}

async function openOrReset(): Promise<IDBPDatabase<CourtSettingsDb>> {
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

function db(): Promise<IDBPDatabase<CourtSettingsDb>> {
  dbPromise ??= openOrReset().catch((error: unknown) => {
    dbPromise = null; // let the next call try again
    throw error;
  });
  return dbPromise;
}

export class IndexedDbCourtSettingsRepository implements CourtSettingsRepository {
  /* Per tab, like a signed-in session: two tabs can be two seats. */
  private username: string | null = null;

  private signedIn(): string {
    if (!this.username) throw new Error("court-settings: no court login is signed in.");
    return this.username;
  }

  async getSettings(): Promise<CourtAccountSettings> {
    const stored = await (await db()).get("accounts", this.signedIn());
    return stored === undefined ? EMPTY_COURT_ACCOUNT_SETTINGS : parseCourtAccountSettings(stored);
  }

  async saveSettings(settings: CourtAccountSettings): Promise<void> {
    // Keep only what has the shape the app reads, as the backend would refuse the rest.
    await (await db()).put("accounts", parseCourtAccountSettings(settings), this.signedIn());
  }

  async getSignInCourtroom(username: string): Promise<string | null> {
    if (!username.trim()) return null;
    const stored = await (await db()).get("accounts", username);
    return stored === undefined
      ? null
      : (parseCourtAccountSettings(stored).signInCourtroom ?? null);
  }

  /**
   * Any password is the right one, the same bargain the sandbox sign-in makes: there is
   * nothing to check it against (lib/employee/sign-in.ts). Like the backend, it refuses an
   * empty one and needs a signed-in login.
   */
  async checkCurrentPassword(password: string): Promise<boolean> {
    this.signedIn();
    if (!password) throw new Error("court-settings.checkCurrentPassword needs a password.");
    return true;
  }

  async viewAs(username: string): Promise<void> {
    if (!username.trim()) throw new Error("court-settings.viewAs needs a username.");
    this.username = username;
  }

  async clear(): Promise<void> {
    await (await db()).clear("accounts");
  }
}
