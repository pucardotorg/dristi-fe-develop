/**
 * The advocate sandbox: answers the contract from IndexedDB in this browser. Design
 * owns this file.
 *
 * Behave like a server: every method is async, checks its input the way the backend
 * will, and can fail. Home's reads answer from the demo day (`../home-demo.ts`), worked
 * out afresh on each call and never stored, so a reload always shows the same day. No
 * stores yet: the database is opened only by `clear()`.
 */

import { deleteDB, openDB, type IDBPDatabase } from "idb";

import { browserCourt } from "@/lib/court/browser";
import { addSandboxTask } from "@/lib/tasks/data/indexeddb";
import type { Case, Task } from "@/lib/tasks/types";

import { busyDay, DEMO_COURTS, DEMO_JOINED, DEMO_NEXT_COURTS, homeDay } from "../home-demo";
import { homeDayForCourt, takeActionTaskOf } from "../home-task-demo";
import type { HearingsToday, HomeDay } from "../types";
import type { AdvocateRepository } from "./repository";

const DB_NAME = "dristi-advocate";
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

export class IndexedDbAdvocateRepository implements AdvocateRepository {
  /** The heavy demo day (8 overdue, 7 due today, 5 due tomorrow, 16 waiting): it shows how
      Home holds up at scale (owner, 2026-11-19). */
  async getHomeDay(): Promise<HomeDay> {
    return homeDayForCourt(busyDay(homeDay()), browserCourt());
  }

  /** Puts the to-do's task and case in the tasks sandbox the first time it is opened, so its
      window, and the signing page it may lead to, find it like any other task. */
  async openHomeTask(homeTaskId: string): Promise<{ task: Task; case: Case } | null> {
    const home = (await this.getHomeDay()).tasks.find((t) => t.id === homeTaskId);
    if (!home) return null;
    const { task, case: kase } = takeActionTaskOf(home);
    return { task: await addSandboxTask(task, kase), case: kase };
  }

  async getHearingsToday(): Promise<HearingsToday> {
    return { courts: DEMO_COURTS, nextCourts: DEMO_NEXT_COURTS };
  }

  async listJoinedCases(): Promise<Record<string, string>> {
    return { ...DEMO_JOINED };
  }

  async clear(): Promise<void> {
    const database = await db();
    const stores = [...database.objectStoreNames];
    if (stores.length === 0) return;
    const tx = database.transaction(stores, "readwrite");
    await Promise.all([...stores.map((store) => tx.objectStore(store).clear()), tx.done]);
  }
}
