/**
 * The citizen-settings sandbox: answers the contract from IndexedDB in this browser. Design
 * owns this file.
 *
 * Behave like a server: every method is async, checks its input the way the backend
 * will, and can fail. Each account's Settings are kept under the account it signed in
 * with (`viewAs`), so the demo clerk's never mix with the advocate's. Data saved here
 * survives a page reload. Settings kept in `localStorage` by earlier builds of this
 * branch are not carried over: the sandbox starts fresh.
 */

import { deleteDB, openDB, type DBSchema, type IDBPDatabase } from "idb";

import { SELF } from "@/lib/access/content";

import { EMPTY_CITIZEN_ACCOUNT_SETTINGS, SANDBOX_ACCOUNT } from "../account";
import { parseCitizenAccountSettings } from "../parse";
import type { CitizenAccountSettings, OfficeMembership } from "../types";
import type { CitizenSettingsRepository } from "./repository";

interface CitizenSettingsDb extends DBSchema {
  /** One record per account, keyed by the account (a mobile number, or `SANDBOX_ACCOUNT`). */
  accounts: { key: string; value: CitizenAccountSettings };
}

const DB_NAME = "dristi-citizen-settings";
// Raise this when you add a store, and create stores only if they're missing, so a
// browser on an older version upgrades cleanly. A browser on a newer version (from
// another branch) is reset, below.
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<CitizenSettingsDb>> | null = null;

function openDatabase(): Promise<IDBPDatabase<CitizenSettingsDb>> {
  return openDB<CitizenSettingsDb>(DB_NAME, DB_VERSION, {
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

async function openOrReset(): Promise<IDBPDatabase<CitizenSettingsDb>> {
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

function db(): Promise<IDBPDatabase<CitizenSettingsDb>> {
  dbPromise ??= openOrReset().catch((error: unknown) => {
    dbPromise = null; // let the next call try again
    throw error;
  });
  return dbPromise;
}

export class IndexedDbCitizenSettingsRepository implements CitizenSettingsRepository {
  /* Per tab, like a signed-in session: two tabs can be two people. */
  private account = SANDBOX_ACCOUNT;

  async getSettings(): Promise<CitizenAccountSettings> {
    const stored = await (await db()).get("accounts", this.account);
    return stored === undefined
      ? EMPTY_CITIZEN_ACCOUNT_SETTINGS
      : parseCitizenAccountSettings(stored);
  }

  async saveSettings(settings: CitizenAccountSettings): Promise<void> {
    // Keep only what has the shape the app reads, as the backend would refuse the rest.
    await (await db()).put("accounts", parseCitizenAccountSettings(settings), this.account);
  }

  /*
   * The demo clerk works in the demo advocate's office on all her cases (the People
   * fixtures). Only the clerk's Settings ask, so it does not depend on `viewAs`, which may
   * not have answered yet when the section loads.
   */
  async listOffices(): Promise<OfficeMembership[]> {
    return [{ advocateName: SELF.name, access: "all", since: "2026-08-12" }];
  }

  async viewAs(account: string): Promise<void> {
    if (!account.trim()) throw new Error("citizen-settings.viewAs needs an account.");
    this.account = account;
  }

  async clear(): Promise<void> {
    const database = await db();
    await database.clear("accounts");
  }
}
