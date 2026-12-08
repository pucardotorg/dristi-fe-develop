"use client";

import * as React from "react";

import { isApiError } from "@/lib/api";
import { isNotIntegratedError } from "@/lib/data/source";
import { getScrutinyRepository } from "@/lib/employee/scrutiny/data";
import { canSaveDraft } from "@/lib/employee/scrutiny/field";
import type {
  Draft,
  FlagDraft,
  FlagEdit,
  FlagRaiseAgain,
  FlatField,
  FlagMap,
  LinkedDoc,
  ReturnRound,
  SavedFlagMap,
  ScrutinyCase,
  ScrutinyLookups,
} from "@/lib/employee/scrutiny/types";

/** Whether the note box takes the caret when the composer opens — resolved once. */
export type PendingFocus = "note" | null;

/** Why a write failed, as a token the screens translate (never a raw backend message). */
export type WriteError = "generic" | "not-connected";

/** Why a send-back could not go through — `stale` is the case moving under the officer. */
export type SendBackError = WriteError | "stale";

/** What `sendBack` resolves to, so the dialog branches without touching the API layer. */
export type SendBackResult = { ok: true } | { ok: false; error: SendBackError };

export interface ScrutinyState {
  flags: FlagMap;
  /** The backend flag id behind each raised item, by field/row id — so an edit or a
   *  withdrawal names the right flag. A raised item with no entry has not saved yet. */
  flagIds: Record<string, string>;
  /** Returned items the officer has accepted as answered, by field id. */
  accepted: Record<string, true>;
  selectedId: string | null;
  composeField: string | null;
  draft: Draft | null;
  pendingFocus: PendingFocus;
  /** The field/row whose flag is being saved right now — the composer's Save shows it. */
  saving: string | null;
  /** The composer's inline save error, said where the officer is working. */
  saveError: WriteError | null;
  /** A background write that failed (a withdrawal) — surfaced by the workbench as a toast. */
  actionError: WriteError | null;
}

const EMPTY: ScrutinyState = {
  flags: {},
  flagIds: {},
  accepted: {},
  selectedId: null,
  composeField: null,
  draft: null,
  pendingFocus: null,
  saving: null,
  saveError: null,
  actionError: null,
};

/** What the composer leaves behind when it closes, however it closes. */
const CLOSED = {
  composeField: null,
  draft: null,
} as const;

/* ── pure transitions ────────────────────────────────────────────────────── */
/*
 * The state changes live here as plain functions of (state, event) so the flow that
 * writes two items in one act can be read — and tested — without a renderer. The hook
 * below is the React wrapper around them, nothing more.
 */

/**
 * Saving writes the field item and, when one was linked, the document item — in one act,
 * because they were composed as one thought.
 */
export function applySaveFlag(s: ScrutinyState, look: ScrutinyLookups): ScrutinyState {
  const id = s.composeField;
  const draft = s.draft;
  if (!id || !draft) return s;
  const field = look.fieldById[id];
  if (!field || !canSaveDraft(field, draft)) return s;

  const flags: FlagMap = { ...s.flags };
  const previous = flags[id];
  const linked = draft.linked;

  // "Don't flag the upload" on an item that had one: the partner goes at save time, not
  // at the click — nothing is destroyed until the officer commits.
  const dropped = previous?.linkedTo;
  if (dropped && dropped !== linked?.rowId && flags[dropped]?.linkedFrom === id) {
    delete flags[dropped];
  }

  flags[id] = {
    reason: draft.reason,
    comment: draft.text.trim() || null,
    linkedTo: linked ? linked.rowId : null,
    linkedFrom: previous?.linkedFrom ?? null,
  };

  if (linked) {
    flags[linked.rowId] = {
      reason: linked.reason,
      // Never the field note: that one is about the value, this one is about the file.
      // Two items repeating one sentence leave the advocate unable to tell what answers
      // what.
      comment: linked.note.trim() || null,
      linkedTo: null,
      linkedFrom: id,
    };
  }

  return { ...s, flags, ...CLOSED };
}

/**
 * Removing an item never removes its partner. A bad scan is still a bad scan after the
 * field flag goes; the link is what is cut, not the other grant.
 */
export function applyRemoveFlag(s: ScrutinyState, id: string): ScrutinyState {
  const removed = s.flags[id];
  if (!removed) return s;

  const flags: FlagMap = { ...s.flags };
  delete flags[id];

  for (const partnerId of [removed.linkedTo, removed.linkedFrom]) {
    const partner = partnerId ? flags[partnerId] : undefined;
    if (!partnerId || !partner) continue;
    flags[partnerId] = {
      ...partner,
      linkedTo: partner.linkedTo === id ? null : partner.linkedTo,
      linkedFrom: partner.linkedFrom === id ? null : partner.linkedFrom,
    };
  }

  return {
    ...s,
    flags,
    ...(s.composeField === id ? CLOSED : null),
  };
}

/**
 * The document item left standing when this one is removed — what the toast has to be
 * honest about. Removing the document item strands nothing, so it answers null.
 */
export function survivingPartner(flags: FlagMap, id: string): string | null {
  const partnerId = flags[id]?.linkedTo;
  return partnerId && flags[partnerId] ? partnerId : null;
}

/** Open the linked sub-composer for a document. Nothing is created until Save. */
export function applyLinkDoc(
  s: ScrutinyState,
  docId: string,
  look: ScrutinyLookups,
): ScrutinyState {
  const rowId = look.docRow[docId];
  if (!s.draft || !rowId) return s;
  return {
    ...s,
    draft: {
      ...s.draft,
      linked:
        s.draft.linked?.rowId === rowId ? s.draft.linked : { rowId, docId, reason: null, note: "" },
    },
  };
}

/* ── re-scrutiny: the officer's answer to each returned item ─────────────── */

/**
 * Where one returned item stands. Raising it again is an ordinary flag on the same row,
 * so the send-back path, the review dialog and the advocate's screen need nothing new;
 * a flag outranks an acceptance, because the two cannot both be the officer's answer.
 */
export type Verdict = "unchecked" | "accepted" | "raised";

export function verdictOf(s: Pick<ScrutinyState, "flags" | "accepted">, fieldId: string): Verdict {
  if (s.flags[fieldId]) return "raised";
  return s.accepted[fieldId] ? "accepted" : "unchecked";
}

/** Returned items with no answer from the officer yet — what holds forwarding back. */
export function uncheckedCount(
  s: Pick<ScrutinyState, "flags" | "accepted">,
  round: ReturnRound | null,
): number {
  return (round?.items ?? []).filter((item) => verdictOf(s, item.fieldId) === "unchecked").length;
}

export function applyAccept(s: ScrutinyState, id: string): ScrutinyState {
  if (s.flags[id]) return s;
  return { ...s, accepted: { ...s.accepted, [id]: true } };
}

export function applyUndoAccept(s: ScrutinyState, id: string): ScrutinyState {
  if (!s.accepted[id]) return s;
  const accepted = { ...s.accepted };
  delete accepted[id];
  return { ...s, accepted };
}

/**
 * Raise a returned item again: the ordinary composer on that row, started from the note
 * that went back last time — the officer is usually repeating or sharpening it, and a
 * blank box would make them retype their own words. Any acceptance is withdrawn.
 */
export function applyRaiseAgain(
  s: ScrutinyState,
  id: string,
  note: string,
  look: ScrutinyLookups,
): ScrutinyState {
  if (!look.fieldById[id] || s.flags[id]) return s;
  const settled = applyUndoAccept(s, id);
  return {
    ...settled,
    selectedId: id,
    composeField: id,
    pendingFocus: "note",
    draft: { text: note, reason: null, linked: null },
  };
}

/* ── persistence: seeding and the write plan ──────────────────────────────── */

/**
 * The opening state for a case: the flags already drafted on the round
 * (`caseData.savedFlags`), with their backend ids, so reopening resumes the work. A case
 * with none opens empty, exactly as before.
 */
export function seedState(caseData: ScrutinyCase): ScrutinyState {
  const saved: SavedFlagMap = caseData.savedFlags ?? {};
  const flags: FlagMap = {};
  const flagIds: Record<string, string> = {};
  for (const [id, { flag, flagId }] of Object.entries(saved)) {
    flags[id] = flag;
    flagIds[id] = flagId;
  }
  return { ...EMPTY, flags, flagIds };
}

/** One write the repository must do to make the server match the composed draft. */
export type FlagWrite =
  | { kind: "create"; input: FlagDraft }
  | { kind: "raise-again"; flagId: string; input: FlagRaiseAgain }
  | { kind: "edit"; flagId: string; input: FlagEdit }
  | { kind: "withdraw"; flagId: string; id: string };

/** The saved flag ids around the field being composed, read from state. */
export interface PriorFlag {
  /** The field's own saved flag id, or undefined when it is being raised for the first time. */
  fieldFlagId: string | undefined;
  /** The Documents row of the linked document last saved with it, if any. */
  partnerRowId: string | null;
  /** That linked document flag's id. */
  partnerFlagId: string | undefined;
  /**
   * On a re-scrutiny, the previous round's flag that sent this row back
   * (`ReturnedItem.flagId`). Its first save is then a raise again of that flag, not a new
   * flag (spec 0024 §4.5).
   */
  returnedFlagId?: string;
  /** The same, for each bundle document sent back last round: document id → flag id. */
  returnedFlagOfDoc?: Record<string, string>;
}

/**
 * The minimal set of writes a save needs, by diffing what is saved against the draft. A new
 * item is one `create` (its linked document rides along as the backend's "Save both"); an
 * edit is a note/reason change on the field and, as the officer added, kept or dropped the
 * linked document, a `create`, `edit` or `withdraw` of its flag. An item the previous round
 * sent back is raised again instead of created, and so is a linked document that was sent
 * back too. Pure, so the orchestration is testable without a server.
 */
export function planFlagWrites(field: FlatField, draft: Draft, prior: PriorFlag): FlagWrite[] {
  const note = draft.text.trim();
  const docrow = field.docrow;
  const ops: FlagWrite[] = [];

  if (prior.fieldFlagId) {
    ops.push({
      kind: "edit",
      flagId: prior.fieldFlagId,
      input: docrow ? { note, reason: draft.reason } : { note },
    });
  } else if (prior.returnedFlagId) {
    ops.push({
      kind: "raise-again",
      flagId: prior.returnedFlagId,
      input: docrow ? { note, reason: draft.reason } : { note },
    });
    // A raise again takes no "Save both", so its linked document is its own write: raised
    // again too when it was sent back last round, else a new document flag.
    const linked = draft.linked;
    if (!docrow && linked) {
      const linkedNote = linked.note.trim();
      const docFlagId = prior.returnedFlagOfDoc?.[linked.docId];
      ops.push(
        docFlagId
          ? {
              kind: "raise-again",
              flagId: docFlagId,
              input: { note: linkedNote, reason: linked.reason },
            }
          : {
              kind: "create",
              input: {
                target: "document",
                ref: linked.docId,
                note: linkedNote,
                reason: linked.reason,
                documentIssue: null,
              },
            },
      );
    }
  } else {
    ops.push({
      kind: "create",
      input: docrow
        ? { target: "document", ref: docrow, note, reason: draft.reason, documentIssue: null }
        : {
            target: "field",
            ref: field.id,
            note,
            reason: null,
            documentIssue: draft.linked
              ? {
                  documentId: draft.linked.docId,
                  reason: draft.linked.reason,
                  note: draft.linked.note.trim(),
                }
              : null,
          },
    });
  }

  // The linked document only exists for a field being composed, and only an *edit* resolves
  // it here — a new field carries it in its own create above (the backend's "Save both").
  if (!docrow && prior.fieldFlagId) {
    const linked = draft.linked;
    if (prior.partnerRowId && prior.partnerFlagId && !linked) {
      ops.push({ kind: "withdraw", flagId: prior.partnerFlagId, id: prior.partnerRowId });
    } else if (prior.partnerRowId && prior.partnerFlagId && linked) {
      ops.push({
        kind: "edit",
        flagId: prior.partnerFlagId,
        input: { note: linked.note.trim(), reason: linked.reason },
      });
    } else if (!prior.partnerRowId && linked) {
      ops.push({
        kind: "create",
        input: {
          target: "document",
          ref: linked.docId,
          note: linked.note.trim(),
          reason: linked.reason,
          documentIssue: null,
        },
      });
    }
  }

  return ops;
}

/**
 * The previous round's flag ids behind a re-scrutiny's returned rows: by row id, and by
 * bundle document for a returned document row. Items without a flag id (the sandbox's
 * fixtures) are left out, so a save there drafts a new flag as before.
 */
export function returnedFlagIds(
  round: ReturnRound | null,
  fieldById: Record<string, FlatField>,
): { byRow: Record<string, string>; byDoc: Record<string, string> } {
  const byRow: Record<string, string> = {};
  const byDoc: Record<string, string> = {};
  for (const item of round?.items ?? []) {
    if (!item.flagId) continue;
    byRow[item.fieldId] = item.flagId;
    const docId = fieldById[item.fieldId]?.docrow;
    if (docId) byDoc[docId] = item.flagId;
  }
  return { byRow, byDoc };
}

/** A write failure as a token the screens translate: the "not connected yet" case apart. */
export function errorToken(error: unknown): WriteError {
  return isNotIntegratedError(error) ? "not-connected" : "generic";
}

/** A send-back failure as a token: the stale-case (412 / E08005) case told from the rest. */
export function sendBackErrorToken(error: unknown): SendBackError {
  if (isNotIntegratedError(error)) return "not-connected";
  // The optimistic lock was refused: the case moved since the detail was read.
  if (isApiError(error) && (error.status === 412 || error.codes.includes("E08005"))) return "stale";
  return "generic";
}

/* ── the hook ────────────────────────────────────────────────────────────── */

/**
 * Everything the officer does to one case. Kept out of the views so the
 * rendering stays a pure function of this state — the HTML reference tangled
 * the two in a single script and paid for it in re-render bugs.
 */
export function useScrutinyState(caseData: ScrutinyCase) {
  // Seed from the flags already drafted on the round, so reopening resumes the work.
  const [state, setState] = React.useState<ScrutinyState>(() => seedState(caseData));

  /* The latest state for the async save/withdraw handlers to read, since they run after the
     click's render and a stale closure would plan against the wrong draft. */
  const stateRef = React.useRef(state);
  stateRef.current = state;

  /* The repository and the id the writes name — the case id against the backend, the
     filing's `no` in the sandbox, the same id the detail was read by. */
  const repo = React.useMemo(() => getScrutinyRepository(), []);
  const caseId = caseData.filing.caseId ?? caseData.filing.no;
  /* Start (claim) the round once, before the first flag. Idempotent on the backend; a ref
     so a re-render does not re-send it. */
  const started = React.useRef(false);

  /* The two id→record maps the pure transitions resolve against, from this case. Built
     once per case so the callbacks below keep a stable identity between renders. */
  const { fieldById, docRow } = caseData;
  const look = React.useMemo<ScrutinyLookups>(() => ({ fieldById, docRow }), [fieldById, docRow]);

  /* On a re-scrutiny, the previous round's flag behind each returned row, so a save there
     raises it again rather than creating a new flag. Empty on a first scrutiny and in the
     sandbox, whose returned rounds carry no flag ids. */
  const returnedFlags = React.useMemo(
    () => returnedFlagIds(caseData.returned, fieldById),
    [caseData.returned, fieldById],
  );

  const patch = React.useCallback(
    (next: Partial<ScrutinyState>) => setState((s) => ({ ...s, ...next })),
    [],
  );

  /* ── selection ─────────────────────────────────────────────────────────── */

  const selectField = React.useCallback((id: string) => {
    setState((s) => ({ ...s, selectedId: id }));
  }, []);

  /* ── composer ──────────────────────────────────────────────────────────── */

  const openComposer = React.useCallback(
    (id: string) => {
      setState((s) => {
        const field = fieldById[id];
        if (!field) return s;
        const existing = s.flags[id];

        if (existing) {
          // Editing something already raised — start from what is there, never blank.
          // That includes the linked document item, restored to its saved state so
          // "Don't flag the upload" is a decision the officer can still take back.
          const partnerId = existing.linkedTo;
          const partner = partnerId ? s.flags[partnerId] : undefined;
          const linked: LinkedDoc | null =
            partnerId && partner
              ? {
                  rowId: partnerId,
                  docId: fieldById[partnerId]?.docrow ?? "",
                  reason: partner.reason,
                  note: partner.comment ?? "",
                }
              : null;

          return {
            ...s,
            selectedId: id,
            composeField: id,
            pendingFocus: "note",
            draft: {
              text: existing.comment ?? "",
              reason: existing.reason,
              linked,
            },
          };
        }

        // The officer says what is wrong; the advocate enters the right value. There is
        // no proposed-value box to prefill, so the note takes the caret.
        return {
          ...s,
          selectedId: id,
          composeField: id,
          pendingFocus: "note",
          draft: {
            text: "",
            reason: null,
            linked: null,
          },
        };
      });
    },
    [fieldById],
  );

  const closeComposer = React.useCallback(() => {
    patch({ ...CLOSED });
  }, [patch]);

  const updateDraft = React.useCallback((next: Partial<Draft>) => {
    setState((s) => (s.draft ? { ...s, draft: { ...s.draft, ...next } } : s));
  }, []);

  const clearPendingFocus = React.useCallback(() => {
    setState((s) => (s.pendingFocus ? { ...s, pendingFocus: null } : s));
  }, []);

  /**
   * Persist the composed flag, then settle the UI. The officer's own draft goes to the
   * backend before it is shown as saved (the composer holds, showing `saving`), so a
   * failure keeps the note on screen to retry rather than losing it. On success the server's
   * flags — the field, any linked document, and the dates a date flag also marked — are
   * merged, so the count matches what a send-back would raise.
   */
  const saveFlag = React.useCallback(async () => {
    const s = stateRef.current;
    const id = s.composeField;
    const draft = s.draft;
    if (!id || !draft) return;
    const field = fieldById[id];
    if (!field || !canSaveDraft(field, draft)) return;

    const partnerRowId = s.flags[id]?.linkedTo ?? null;
    const prior: PriorFlag = {
      fieldFlagId: s.flagIds[id],
      partnerRowId,
      partnerFlagId: partnerRowId ? s.flagIds[partnerRowId] : undefined,
      returnedFlagId: returnedFlags.byRow[id],
      returnedFlagOfDoc: returnedFlags.byDoc,
    };
    const ops = planFlagWrites(field, draft, prior);

    setState((st) => ({ ...st, saving: id, saveError: null }));
    try {
      if (!started.current && ops.some((op) => op.kind === "create" || op.kind === "raise-again")) {
        await repo.startScrutiny(caseId);
        started.current = true;
      }
      const minted: SavedFlagMap = {};
      const withdrawn: string[] = [];
      for (const op of ops) {
        if (op.kind === "create") Object.assign(minted, await repo.draftFlag(caseId, op.input));
        else if (op.kind === "raise-again")
          Object.assign(minted, await repo.raiseAgain(caseId, op.flagId, op.input));
        else if (op.kind === "edit") await repo.editFlag(caseId, op.flagId, op.input);
        else {
          await repo.withdrawFlag(caseId, op.flagId);
          withdrawn.push(op.id);
        }
      }
      setState((st) => {
        // The officer may have moved on; only settle if still composing this item.
        if (st.composeField !== id) return { ...st, saving: null };
        const next = applySaveFlag(st, look);
        const flags = { ...next.flags };
        const flagIds = { ...st.flagIds };
        for (const [feId, saved] of Object.entries(minted)) {
          flags[feId] = saved.flag;
          flagIds[feId] = saved.flagId;
        }
        for (const feId of withdrawn) {
          delete flags[feId];
          delete flagIds[feId];
        }
        return { ...next, flags, flagIds, saving: null, saveError: null };
      });
    } catch (error) {
      setState((st) => ({ ...st, saving: null, saveError: errorToken(error) }));
    }
  }, [caseId, fieldById, look, repo, returnedFlags]);

  /**
   * Withdraw a flag optimistically, then on the backend. Answers with the document item left
   * standing, so the caller can say so — a removal whose consequence is invisible is the one
   * that needs stating. A failed withdrawal is rolled back and surfaced as `actionError`.
   */
  const removeFlag = React.useCallback(
    (id: string): string | null => {
      const s = stateRef.current;
      const flag = s.flags[id];
      if (!flag) return null;
      const partner = survivingPartner(s.flags, id);
      const flagId = s.flagIds[id];
      const prevFlags = s.flags;
      const prevFlagIds = s.flagIds;

      setState((st) => {
        const next = applyRemoveFlag(st, id);
        const flagIds = { ...st.flagIds };
        delete flagIds[id];
        return { ...next, flagIds };
      });

      if (flagId) {
        repo.withdrawFlag(caseId, flagId).catch((error) => {
          setState((st) => ({
            ...st,
            flags: prevFlags,
            flagIds: prevFlagIds,
            actionError: errorToken(error),
          }));
        });
      }
      return partner;
    },
    [caseId, repo],
  );

  /**
   * Raise every draft and send the case back to the filer. Resolves to a result the dialog
   * branches on — a failure classified here (the API layer), so the dialog stays clear of it.
   */
  const sendBack = React.useCallback(async (): Promise<SendBackResult> => {
    try {
      await repo.sendBack(caseId, caseData.workflowVersion ?? null);
      return { ok: true };
    } catch (error) {
      return { ok: false, error: sendBackErrorToken(error) };
    }
  }, [caseId, caseData.workflowVersion, repo]);

  const clearActionError = React.useCallback(() => {
    setState((st) => (st.actionError ? { ...st, actionError: null } : st));
  }, []);

  /* ── the linked document item ──────────────────────────────────────────── */

  /** Open the linked sub-composer — from the question, or from the standing link. */
  const linkDoc = React.useCallback(
    (docId: string) => {
      setState((s) => applyLinkDoc(s, docId, look));
    },
    [look],
  );

  const updateLinked = React.useCallback((next: Partial<LinkedDoc>) => {
    setState((s) =>
      s.draft?.linked ? { ...s, draft: { ...s.draft, linked: { ...s.draft.linked, ...next } } } : s,
    );
  }, []);

  const clearLinked = React.useCallback(() => {
    setState((s) => (s.draft ? { ...s, draft: { ...s.draft, linked: null } } : s));
  }, []);

  /* ── re-scrutiny ───────────────────────────────────────────────────────── */

  const accept = React.useCallback((id: string) => {
    setState((s) => applyAccept(s, id));
  }, []);

  const undoAccept = React.useCallback((id: string) => {
    setState((s) => applyUndoAccept(s, id));
  }, []);

  const raiseAgain = React.useCallback(
    (id: string, note: string) => {
      setState((s) => applyRaiseAgain(s, id, note, look));
    },
    [look],
  );

  const reset = React.useCallback(() => {
    setState(EMPTY);
  }, []);

  return {
    ...state,
    selectField,
    openComposer,
    closeComposer,
    updateDraft,
    clearPendingFocus,
    saveFlag,
    removeFlag,
    linkDoc,
    updateLinked,
    clearLinked,
    accept,
    undoAccept,
    raiseAgain,
    sendBack,
    clearActionError,
    reset,
  };
}

export type ScrutinyController = ReturnType<typeof useScrutinyState>;
