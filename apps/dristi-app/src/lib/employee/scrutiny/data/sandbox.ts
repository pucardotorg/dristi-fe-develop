/**
 * The scrutiny queue without a backend — for `npm run dev:sandbox` and design review.
 * Design owns this file. It answers the queue from the demo fixtures (`../fixtures`),
 * reusing the same selectors the screen used to call directly (`../queue`), so the sandbox
 * filters exactly as the backend does: claimed and search first, then the count per tab,
 * then the chosen tab's rows.
 *
 * The write path (start, draft/edit/withdraw a flag, send back) keeps the officer's draft
 * flags in memory, per case, so the workbench behaves like the backend: flags persist as
 * the officer raises them, reopening the case shows them, and sending back needs at least
 * one. The store lives for the tab's lifetime (it resets on reload, like the rest of the
 * sandbox) and is never written to browser storage — this is demo state, not data.
 */

import { browserCourt } from "@/lib/court/browser";
import { courtProfile } from "@/lib/court/profiles";

import { filingIn, scrutinyCaseFor } from "../case";
import { DOC_REASONS } from "../sections";
import { QUEUE } from "../fixtures";
import { filterQueue } from "../queue";
import type { Ball, FlagDraft, FlagEdit, SavedFlagMap, ScrutinyCase } from "../types";

import type { ScrutinyQueuePage, ScrutinyQueueParams, ScrutinyRepository } from "./repository";

const BALLS: Ball[] = ["registry", "advocate", "closed"];

/** One flag the sandbox is holding, before it is sent back. */
interface StoredFlag {
  flagId: string;
  target: "field" | "document";
  /** The field id (`field`) or the Evidence › Documents row id (`document`). */
  feId: string;
  note: string;
  reason: string | null;
  /** The other flag of a "Save both" pair, by flag id. */
  linkedFlagId: string | null;
}

/** A case's draft flags and its version, held for the tab's lifetime only. */
interface CaseDrafts {
  version: number;
  flags: StoredFlag[];
}

const DRAFTS = new Map<string, CaseDrafts>();
let nextId = 1;

function draftsFor(caseId: string): CaseDrafts {
  let entry = DRAFTS.get(caseId);
  if (!entry) {
    entry = { version: 1, flags: [] };
    DRAFTS.set(caseId, entry);
  }
  return entry;
}

/** The stored flags → the screen's `SavedFlagMap`, resolving each pair's two ends. */
function savedFlagsOf(entry: CaseDrafts): SavedFlagMap {
  const feIdByFlag = new Map(entry.flags.map((flag) => [flag.flagId, flag.feId]));
  const out: SavedFlagMap = {};
  for (const flag of entry.flags) {
    const linkedFe = flag.linkedFlagId ? (feIdByFlag.get(flag.linkedFlagId) ?? null) : null;
    out[flag.feId] = {
      flagId: flag.flagId,
      flag: {
        reason: flag.target === "field" ? null : flag.reason,
        comment: flag.note.trim() || null,
        linkedTo: flag.target === "field" ? linkedFe : null,
        linkedFrom: flag.target === "field" ? null : linkedFe,
      },
    };
  }
  return out;
}

/** Mirror the backend's note gate: a field needs a note; a document, a reason or a note. */
function requireNote(target: "field" | "document", note: string, reason: string | null): void {
  if (target === "field" && !note.trim()) {
    throw new Error("Add a note for the advocate.");
  }
  if (target === "document" && !note.trim() && !reason) {
    throw new Error("A document issue needs a reason or a note.");
  }
  if (reason && !DOC_REASONS.includes(reason as (typeof DOC_REASONS)[number])) {
    throw new Error("Choose one of the document reasons.");
  }
}

export class SandboxScrutinyRepository implements ScrutinyRepository {
  async listQueue({ tab, claimed, search }: ScrutinyQueueParams): Promise<ScrutinyQueuePage> {
    // Count every tab under the same claimed/search filter, the way the backend's
    // TabCountPagination does; `countByBall` here counts the already-filtered list.
    const { caseTypes } = courtProfile(browserCourt());
    const queue = QUEUE.map((filing) => filingIn(filing, caseTypes));
    const counts = Object.fromEntries(
      BALLS.map((ball) => [ball, filterQueue(queue, ball, claimed, search).length]),
    ) as Record<Ball, number>;
    return { rows: filterQueue(queue, tab, claimed, search), counts };
  }

  async getCaseDetail(caseId: string): Promise<ScrutinyCase | null> {
    // The showcase, assembled from fixtures: the hand-authored case keeps its real scans
    // and the rest derive from their queue row. `signing` is the selected court's, which
    // decides whether the affidavit is read with its oath.
    const { signing, caseTypes } = courtProfile(browserCourt());
    const showcase = scrutinyCaseFor(caseId, signing, caseTypes);
    if (!showcase) return null;
    const entry = draftsFor(caseId);
    return { ...showcase, workflowVersion: null, savedFlags: savedFlagsOf(entry) };
  }

  async openDocument(): Promise<Blob> {
    // The showcase bundle renders from fixtures (real scans, facsimiles, generated pages),
    // so the viewer never fetches a document here; satisfy the contract all the same.
    throw new Error("Document streaming is not available in the sandbox.");
  }

  async getComplaintPdf(): Promise<Blob> {
    // Generated pages render from `GENERATED_PAGES` in the sandbox, not from a PDF.
    throw new Error("The complaint PDF is not available in the sandbox.");
  }

  async startScrutiny(caseId: string): Promise<void> {
    // Nothing to claim without a backend; keep the case's store alive so flags persist.
    draftsFor(caseId);
  }

  async draftFlag(caseId: string, input: FlagDraft): Promise<SavedFlagMap> {
    const entry = draftsFor(caseId);
    requireNote(input.target, input.note, input.target === "document" ? input.reason : null);
    if (entry.flags.some((flag) => flag.target === input.target && flag.feId === refId(input))) {
      throw new Error("This target already has a flag in this round.");
    }
    const created: StoredFlag[] = [];
    const flag: StoredFlag = {
      flagId: `sbx-flag-${nextId++}`,
      target: input.target,
      feId: refId(input),
      note: input.note,
      reason: input.target === "document" ? input.reason : null,
      linkedFlagId: null,
    };
    created.push(flag);
    if (input.target === "field" && input.documentIssue) {
      const issue = input.documentIssue;
      requireNote("document", issue.note, issue.reason);
      const doc: StoredFlag = {
        flagId: `sbx-flag-${nextId++}`,
        target: "document",
        feId: `d-${issue.documentId}`,
        note: issue.note,
        reason: issue.reason,
        linkedFlagId: flag.flagId,
      };
      flag.linkedFlagId = doc.flagId;
      created.push(doc);
    }
    entry.flags.push(...created);
    const createdIds = new Set(created.map((flag) => flag.flagId));
    return savedFlagsOf({ ...entry, flags: entry.flags.filter((f) => createdIds.has(f.flagId)) });
  }

  async editFlag(caseId: string, flagId: string, input: FlagEdit): Promise<void> {
    const flag = draftsFor(caseId).flags.find((f) => f.flagId === flagId);
    if (!flag) throw new Error("Only a draft flag can be edited.");
    if (input.note !== undefined) flag.note = input.note;
    if (input.reason !== undefined) flag.reason = flag.target === "document" ? input.reason : null;
    requireNote(flag.target, flag.note, flag.reason);
  }

  async withdrawFlag(caseId: string, flagId: string): Promise<void> {
    const entry = draftsFor(caseId);
    entry.flags = entry.flags.filter((flag) => flag.flagId !== flagId);
  }

  async sendBack(caseId: string, expectedVersion: number | null): Promise<void> {
    const entry = draftsFor(caseId);
    // The sandbox does not version (the detail sends `null`), but mirror the stale check so
    // the behaviour matches the backend if a version is ever passed.
    if (expectedVersion !== null && expectedVersion !== entry.version) {
      throw new Error("The case changed. Reload and try again.");
    }
    if (!entry.flags.length)
      throw new Error("Flag at least one item before sending the case back.");
    // The case leaves the desk: drop its drafts and bump the version, as a send-back does.
    entry.flags = [];
    entry.version += 1;
  }

  async register(
    caseId: string,
    expectedVersion: number | null,
    _registrationType: string,
    _courtroomId: string | null,
  ): Promise<void> {
    const entry = draftsFor(caseId);
    if (expectedVersion !== null && expectedVersion !== entry.version) {
      throw new Error("The case changed. Reload and try again.");
    }
    entry.flags = [];
    entry.version += 1;
  }

  async raiseAgain(_caseId: string, _flagId: string, _note?: string): Promise<SavedFlagMap> {
    // The sandbox has no flag ids for carried items — raise-again is a no-op here.
    return {};
  }

  async forward(
    caseId: string,
    expectedVersion: number | null,
    _registrationType: string,
    _courtroomId: string | null,
  ): Promise<void> {
    const entry = draftsFor(caseId);
    if (expectedVersion !== null && expectedVersion !== entry.version) {
      throw new Error("The case changed. Reload and try again.");
    }
    // Open flags travel with the case to Registration; clear them from the desk store.
    entry.flags = [];
    entry.version += 1;
  }
}

/** The screen id a draft sits on: a field by its id, a document by its Documents row. */
function refId(input: FlagDraft): string {
  return input.target === "document" ? `d-${input.ref}` : input.ref;
}
