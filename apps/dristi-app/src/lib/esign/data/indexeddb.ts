/**
 * The esign sandbox: answers the contract from IndexedDB in this browser. Design
 * owns this file.
 *
 * It stands in for the backend and for C-DAC together. `startSigning` opens a transaction
 * and sends the browser to the app's own stand-in provider page (`/esign/sandbox`) instead
 * of C-DAC; that page reports the person's choice through `settleSandboxTransaction`, as
 * C-DAC's callback does for the backend, and sends the browser to the same landing route
 * the backend redirects to. The signed file is a made-up id: no PDF is signed here.
 *
 * Checks what the backend checks before it calls C-DAC (spec 0015 §6.1): a file id and a
 * placement on a real page with a real size. Like the backend, it refuses a new attempt on
 * a case while an Aadhaar one is still open at C-DAC (left by the browser's Back, say),
 * until that one expires (backend, 2026-12-11).
 *
 * A DSC attempt (`signingMethod` `dsc`) stays on the page instead: the sandbox stands in
 * for the signing utility too (`signWithDscAgent` waits a moment and returns a made-up
 * signature) and for the backend's check of it (`completeSigning`). What goes wrong with it
 * is chosen in the signing window (`setSandboxDscScenario`), so each case can be seen.
 *
 * Transactions survive a page reload, as the round trip through the provider page needs.
 */

import { deleteDB, openDB, type DBSchema, type IDBPDatabase } from "idb";

import { ApiError } from "@/lib/api";

import { DscAgentError, type DscAgentFailure } from "../dsc-agent";
import type { SandboxDscScenario } from "../dsc-cases";
import { SANDBOX_PROVIDER_PATH } from "../esign-flow";
import {
  AADHAAR_SIGNING_METHOD,
  CALLBACK_COMPLETION,
  CLIENT_SIGNATURE_COMPLETION,
  DSC_SIGNING_METHOD,
  type DscLink,
  type EsignTransaction,
  type SandboxSigningOutcome,
  type SigningMethod,
  type SigningRequest,
  type StartSigningInput,
} from "../types";
import type { EsignRepository } from "./repository";

const DB_NAME = "dristi-esign";
// Raise this when you add a store, and create stores only if they're missing, so a
// browser on an older version upgrades cleanly. A browser on a newer version (from
// another branch) is reset, below.
const DB_VERSION = 1;

/** How long the stand-in provider page may take, as the backend's transaction TTL. */
const TTL_MS = 15 * 60 * 1000;

type StoredTransaction = EsignTransaction & { expiresAt: string };

interface EsignDB extends DBSchema {
  transactions: { key: string; value: StoredTransaction };
}

let dbPromise: Promise<IDBPDatabase<EsignDB>> | null = null;

function openDatabase(): Promise<IDBPDatabase<EsignDB>> {
  return openDB<EsignDB>(DB_NAME, DB_VERSION, {
    upgrade(database) {
      if (!database.objectStoreNames.contains("transactions")) {
        database.createObjectStore("transactions", { keyPath: "transactionId" });
      }
    },
    blocking() {
      // Another tab is opening a newer version: let go, so it isn't left waiting.
      void dbPromise?.then((database) => database.close());
      dbPromise = null;
    },
  });
}

async function openOrReset(): Promise<IDBPDatabase<EsignDB>> {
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

function db(): Promise<IDBPDatabase<EsignDB>> {
  dbPromise ??= openOrReset().catch((error: unknown) => {
    dbPromise = null; // let the next call try again
    throw error;
  });
  return dbPromise;
}

function refused(status: number, message: string, code: string): ApiError {
  return new ApiError({ kind: "http", status, message, code });
}

/** An open attempt past its time reads as expired, as on the backend. */
function current(t: StoredTransaction): StoredTransaction {
  const open = t.status === "PENDING" || t.status === "SIGNING";
  return open && Date.parse(t.expiresAt) < Date.now() ? { ...t, status: "EXPIRED" } : t;
}

/** The transaction as the backend reports it: the expiry stays inside the sandbox. */
function publicView(t: StoredTransaction): EsignTransaction {
  return {
    transactionId: t.transactionId,
    status: t.status,
    entityType: t.entityType,
    entityId: t.entityId,
    sourceFileId: t.sourceFileId,
    signedFileId: t.signedFileId,
    failureCode: t.failureCode,
    failureMessage: t.failureMessage,
  };
}

/** What the sandbox offers: Aadhaar e-sign and the DSC, as a state with both enabled. */
const SANDBOX_METHODS: SigningMethod[] = [
  { method: AADHAAR_SIGNING_METHOD, completion: CALLBACK_COMPLETION },
  { method: DSC_SIGNING_METHOD, completion: CLIENT_SIGNATURE_COMPLETION },
];

/** Where a real DSC utility listens (spec 0038 §6.1); the sandbox never calls it. */
const SANDBOX_AGENT_URL = "http://localhost:1620/sign";

/** How long the stand-in utility takes to sign, and how long when it is told to be slow. */
const SANDBOX_AGENT_MS = 1200;
const SANDBOX_SLOW_AGENT_MS = 10_000;

/** What the stand-in utility answers when it can't sign, as the real one would. */
const AGENT_FAILURES: Partial<Record<SandboxDscScenario, DscAgentFailure>> = {
  app: { kind: "unreachable" },
  browser: { kind: "unreachable" },
  setup: { kind: "bad-address" },
  token: { kind: "failed", message: "No DSC token detected" },
};

/**
 * What the stand-in backend refuses a signature with: the code, and whether the attempt is
 * over. The backend has one code for every certificate it won't take (E03032); the
 * SANDBOX_ ones stand for those it is asked to add (`lib/filing/dsc-signing.ts`).
 */
const COMPLETION_FAILURES: Partial<Record<SandboxDscScenario, { status: number; code: string }>> = {
  cert: { status: 403, code: "E03032" },
  wrong: { status: 403, code: "SANDBOX_DSC_NOT_YOURS" },
  expired: { status: 403, code: "SANDBOX_DSC_EXPIRED" },
  refused: { status: 403, code: "SANDBOX_DSC_NOT_LICENSED" },
  verify: { status: 400, code: "E03031" },
  // The backend finds this when the signature is recorded on the case; one place here.
  changed: { status: 400, code: "E07038" },
};

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(signal.reason);
      },
      { once: true },
    );
  });
}

export class IndexedDbEsignRepository implements EsignRepository {
  /** Kept in memory: a reload signs normally again. */
  private dscScenario: SandboxDscScenario = "works";

  async setSandboxDscScenario(scenario: SandboxDscScenario): Promise<void> {
    this.dscScenario = scenario;
  }

  async getDscLink(): Promise<DscLink> {
    return { linked: this.dscScenario !== "link" };
  }

  async listSigningMethods(): Promise<SigningMethod[]> {
    return SANDBOX_METHODS.map((m) => ({ ...m }));
  }

  async startSigning(input: StartSigningInput): Promise<SigningRequest> {
    const p = input.placeholder;
    if (!input.fileId.trim()) {
      throw refused(404, "The document to sign could not be found.", "E03002");
    }
    if (!input.module.trim() || p.page < 1 || p.width < 1 || p.height < 1 || p.x < 0 || p.y < 0) {
      throw refused(400, "The signature placement is not valid for this document.", "E03004");
    }
    const dsc = input.signingMethod === DSC_SIGNING_METHOD;
    if (input.signingMethod && !SANDBOX_METHODS.some((m) => m.method === input.signingMethod)) {
      throw refused(400, "This signing method is not enabled.", "E03028");
    }
    if (dsc && this.dscScenario === "off") {
      throw refused(400, "This signing method is not enabled.", "E03028");
    }
    if (dsc && this.dscScenario === "open") {
      throw refused(403, "You are not permitted to sign this document.", "E03005");
    }
    const database = await db();
    const open = (await database.getAll("transactions")).some(
      (t) =>
        t.entityType === input.entityType &&
        t.entityId === input.entityId &&
        current(t).status === "SIGNING",
    );
    if (open) {
      throw refused(409, "A signing transaction is already open.", "SANDBOX_STILL_OPEN");
    }
    const transaction: StoredTransaction = {
      transactionId: crypto.randomUUID(),
      // A DSC attempt waits for its signature; C-DAC's page is already signing.
      status: dsc ? "PENDING" : "SIGNING",
      entityType: input.entityType,
      entityId: input.entityId,
      sourceFileId: input.fileId,
      signedFileId: null,
      failureCode: null,
      failureMessage: null,
      expiresAt: new Date(Date.now() + TTL_MS).toISOString(),
    };
    await database.put("transactions", transaction);
    if (dsc) {
      return {
        transactionId: transaction.transactionId,
        expiresAt: transaction.expiresAt,
        url: SANDBOX_AGENT_URL,
        method: "POST",
        fields: {
          digest: "0".repeat(64),
          hash_algorithm: "sha256",
          field_name: "Signature1",
          transaction_id: transaction.transactionId,
        },
        completion: CLIENT_SIGNATURE_COMPLETION,
      };
    }
    return {
      transactionId: transaction.transactionId,
      expiresAt: transaction.expiresAt,
      url: SANDBOX_PROVIDER_PATH,
      method: "GET",
      fields: { transaction_id: transaction.transactionId },
      completion: CALLBACK_COMPLETION,
    };
  }

  async retrySigning(transactionId: string): Promise<SigningRequest> {
    const database = await db();
    const stored = await database.get("transactions", transactionId);
    if (!stored) throw refused(404, "No signing transaction with that id.", "E00404");
    if (stored.status === "SUCCESS") {
      throw refused(409, "This signing transaction is already complete.", "E03016");
    }
    // An attempt left by the browser's Back gets no callback from C-DAC, so it stays open,
    // and the backend can't retry it (backend, 2026-12-11).
    const t = current(stored);
    if (t.status === "PENDING" || t.status === "SIGNING") {
      throw refused(409, "This signing transaction is still open.", "SANDBOX_STILL_OPEN");
    }
    // The same transaction, open again, with a fresh time limit.
    const reopened: StoredTransaction = {
      ...stored,
      status: "SIGNING",
      failureCode: null,
      failureMessage: null,
      expiresAt: new Date(Date.now() + TTL_MS).toISOString(),
    };
    await database.put("transactions", reopened);
    return {
      transactionId,
      expiresAt: reopened.expiresAt,
      url: SANDBOX_PROVIDER_PATH,
      method: "GET",
      fields: { transaction_id: transactionId },
      completion: CALLBACK_COMPLETION,
    };
  }

  async signWithDscAgent(request: SigningRequest, signal?: AbortSignal): Promise<string> {
    const failure = AGENT_FAILURES[this.dscScenario];
    if (failure) {
      await wait(SANDBOX_AGENT_MS, signal);
      throw new DscAgentError(failure);
    }
    if (this.dscScenario === "slow") await wait(TTL_MS, signal);
    await wait(this.dscScenario === "long" ? SANDBOX_SLOW_AGENT_MS : SANDBOX_AGENT_MS, signal);
    return btoa(`sandbox-pkcs7:${request.transactionId}`);
  }

  async completeSigning(transactionId: string, pkcs7: string): Promise<EsignTransaction> {
    const database = await db();
    const stored = await database.get("transactions", transactionId);
    if (!stored) throw refused(404, "No signing transaction with that id.", "E00404");
    if (!pkcs7.trim()) throw refused(400, "No signature was provided.", "E03029");
    const t = current(stored);
    if (t.status === "EXPIRED") {
      throw refused(400, "The signing response arrived too late to be accepted.", "E03014");
    }
    // Sent twice (a retried request): the backend answers the result it already has.
    if (t.status === "SUCCESS") return publicView(t);
    if (t.status !== "PENDING") {
      throw refused(409, "This signing transaction can no longer be completed.", "E03016");
    }
    if (this.dscScenario === "save") {
      throw new ApiError({ kind: "network", message: "The server could not be reached." });
    }
    const failure = COMPLETION_FAILURES[this.dscScenario];
    if (failure) {
      const message = "The sandbox refused this signature.";
      await database.put("transactions", {
        ...t,
        status: "FAILURE",
        failureCode: failure.code,
        failureMessage: message,
      });
      throw refused(failure.status, message, failure.code);
    }
    const signed: StoredTransaction = {
      ...t,
      status: "SUCCESS",
      signedFileId: crypto.randomUUID(),
    };
    await database.put("transactions", signed);
    return publicView(signed);
  }

  async getTransaction(transactionId: string): Promise<EsignTransaction> {
    const stored = await (await db()).get("transactions", transactionId);
    if (!stored) throw refused(404, "No signing transaction with that id.", "E00404");
    return publicView(current(stored));
  }

  async settleSandboxTransaction(
    transactionId: string,
    outcome: SandboxSigningOutcome,
  ): Promise<void> {
    const database = await db();
    const stored = await database.get("transactions", transactionId);
    if (!stored) throw refused(404, "No signing transaction with that id.", "E00404");
    const t = current(stored);
    if (t.status !== "SIGNING" && t.status !== "PENDING") {
      throw refused(409, "This signing transaction can no longer be completed.", "E03016");
    }
    await database.put(
      "transactions",
      outcome === "success"
        ? { ...t, status: "SUCCESS", signedFileId: crypto.randomUUID() }
        : outcome === "cancel"
          ? // C-DAC sends no cancel code of its own, only "NA" (backend, 2026-12-11).
            { ...t, status: "FAILURE", failureCode: "SANDBOX_DECLINED", failureMessage: "NA" }
          : {
              ...t,
              status: "FAILURE",
              failureCode: "SANDBOX_DECLINED",
              failureMessage: "Signing failed on the sandbox provider page.",
            },
    );
  }

  async clear(): Promise<void> {
    await (await db()).clear("transactions");
  }
}
