/**
 * The process sandbox: answers the contract from IndexedDB in this browser. Design
 * owns this file.
 *
 * Behaves like a server: every method is async, checks its input the way the backend
 * will, and can fail. **It reseeds on every page load**, like the tasks sandbox: the line
 * is sample data for walking through flows, so a refresh puts every process back as
 * seeded; within a page's life it keeps what was done.
 */

import { deleteDB, openDB, type DBSchema, type IDBPDatabase } from "idb";

import { CURRENT_STAFF } from "@/lib/employee/content";
import { isoDay } from "@/lib/employee/hearings";

import {
  markPublished,
  markSent,
  receiveEnvelopes,
  reasonsFor,
  recordReturns,
  returnProblem,
  sendElectronically,
  signProcesses,
} from "../process";
import { buildProcessPdf } from "../document-pdf";
import {
  FAILS_ON_SEND,
  LASTING_SEND_ERRORS,
  SANDBOX_RETURN_REASONS,
  seedProcesses,
} from "../sandbox";
import type {
  CourtProcess,
  ProcessReturn,
  ProcessReturnReasons,
  ProcessSendResult,
} from "../types";
import type { ProcessRepository } from "./repository";

interface Schema extends DBSchema {
  processes: { key: string; value: CourtProcess };
}

const DB_NAME = "dristi-process";
// Raise this when you add a store, and create stores only if they're missing, so a
// browser on an older version upgrades cleanly. A browser on a newer version (from
// another branch) is reset, below.
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<Schema>> | null = null;

function openDatabase(): Promise<IDBPDatabase<Schema>> {
  return openDB<Schema>(DB_NAME, DB_VERSION, {
    upgrade(database) {
      if (!database.objectStoreNames.contains("processes")) {
        database.createObjectStore("processes", { keyPath: "id" });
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

/** This page's seeding, once: every page load starts the line again. */
let seeded: Promise<void> | null = null;
/** Rows whose one demo failure has been used up this page load. */
const failedOnce = new Set<string>();

function today(): string {
  return isoDay(new Date());
}

async function ready(): Promise<IDBPDatabase<Schema>> {
  const database = await db();
  seeded ??= (async () => {
    const tx = database.transaction("processes", "readwrite");
    await tx.store.clear();
    for (const process of seedProcesses(today())) await tx.store.put(process);
    await tx.done;
    failedOnce.clear();
  })().catch((error: unknown) => {
    seeded = null;
    throw error;
  });
  await seeded;
  return database;
}

function checkIds(ids: string[]): Set<string> {
  if (!Array.isArray(ids) || ids.length === 0) throw new Error("Choose at least one process.");
  return new Set(ids);
}

/** Run a pure act over the whole line and store the rows it changed. */
async function apply(
  ids: Set<string>,
  act: (rows: CourtProcess[]) => CourtProcess[],
): Promise<CourtProcess[]> {
  const database = await ready();
  const rows = await database.getAll("processes");
  const next = act(rows);
  const changed = next.filter((process, index) => process !== rows[index]);
  const tx = database.transaction("processes", "readwrite");
  for (const process of changed) await tx.store.put(process);
  await tx.done;
  return next.filter((process) => ids.has(process.id));
}

export class IndexedDbProcessRepository implements ProcessRepository {
  async listProcesses(): Promise<CourtProcess[]> {
    return (await ready()).getAll("processes");
  }

  async listReturnReasons(): Promise<ProcessReturnReasons> {
    return structuredClone(SANDBOX_RETURN_REASONS);
  }

  async getProcessDocument(id: string): Promise<Blob> {
    const [wanted] = checkIds([id]);
    const process = (await this.listProcesses()).find((row) => row.id === wanted);
    if (!process) throw new Error(`No process ${wanted}.`);
    return buildProcessPdf(process);
  }

  async receiveEnvelopes(ids: string[]): Promise<CourtProcess[]> {
    const wanted = checkIds(ids);
    return apply(wanted, (rows) => receiveEnvelopes(rows, wanted));
  }

  async signProcesses(ids: string[]): Promise<CourtProcess[]> {
    const wanted = checkIds(ids);
    return apply(wanted, (rows) => signProcesses(rows, wanted, today()));
  }

  async markSent(ids: string[]): Promise<CourtProcess[]> {
    const wanted = checkIds(ids);
    return apply(wanted, (rows) => markSent(rows, wanted, today()));
  }

  async publishProcesses(ids: string[]): Promise<CourtProcess[]> {
    const wanted = checkIds(ids);
    return apply(wanted, (rows) => markPublished(rows, wanted, today(), CURRENT_STAFF.name));
  }

  async sendProcesses(ids: string[]): Promise<ProcessSendResult> {
    const wanted = checkIds(ids);
    /* A wrong number or unknown station fails again: a resend goes to the same
       destination. A seeded timeout fails once, then goes. */
    const failure = (process: CourtProcess): string | null => {
      if (process.sendError && LASTING_SEND_ERRORS.has(process.sendError.reason)) {
        return process.sendError.reason;
      }
      const once = FAILS_ON_SEND.get(process.id);
      if (once && !failedOnce.has(process.id)) {
        failedOnce.add(process.id);
        return once;
      }
      return null;
    };
    const stored = await apply(wanted, (rows) =>
      sendElectronically(rows, wanted, today(), failure),
    );
    return {
      sent: stored.filter((process) => process.status === "sent").map((process) => process.id),
      failed: stored.filter((process) => process.status === "errored").map((process) => process.id),
    };
  }

  async recordReturns(entries: ProcessReturn[]): Promise<CourtProcess[]> {
    if (entries.length === 0) throw new Error("Choose at least one return.");
    for (const entry of entries) {
      if (returnProblem(entry))
        throw new Error("Every return needs an outcome, and a reason when negative.");
      if (entry.returnedOn > today()) throw new Error("A return cannot be dated in the future.");
    }
    /* A negative return's reason must come from its type's list, as the backend checks. */
    const byId = new Map((await this.listProcesses()).map((process) => [process.id, process]));
    for (const entry of entries) {
      const process = byId.get(entry.id);
      if (
        entry.reason &&
        process &&
        !reasonsFor(process, SANDBOX_RETURN_REASONS).includes(entry.reason)
      )
        throw new Error("That reason is not on this process type's list.");
    }
    const wanted = new Set(entries.map((entry) => entry.id));
    return apply(wanted, (rows) => recordReturns(rows, entries, CURRENT_STAFF.name));
  }

  async clear(): Promise<void> {
    await (await db()).clear("processes");
    seeded = null;
  }
}
