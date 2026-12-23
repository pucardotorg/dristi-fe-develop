"use client";

/**
 * Exhibit numbers in the case file (CFL-09, CFL-31), from where marking already keeps
 * them: the Documents register's evidence numbers and this visit's marks
 * (`evidence-marks.ts`). A document that is a register row takes that row's number, so
 * both places show the same; anything else is marked as the case file document itself.
 * Shared by the case file and its download, so both number exhibits alike.
 */

import * as React from "react";

import { caseFileRegisterDocumentId } from "./case-file-digital";
import { caseFileBaseId } from "./case-file-format";
import { useSessionValue } from "./demo-session";
import { documentsFile } from "./documents";
import { evidenceMarksKey, parseEvidenceMarks } from "./evidence-marks";
import type { CaseRecord } from "./types";

export type EvidenceTarget = { key: string; title: string; number: string | null };

export type CaseFileEvidence = {
  /**
   * What marking a place in the case file marks, and the number it already has. A copy
   * (CFL-04) resolves to the document it shows.
   */
  targetFor: (nodeId: string, title?: string) => EvidenceTarget;
  /** A document's exhibit number, once marked: `caseFileTree`'s `ExhibitFor`. */
  exhibitFor: (nodeId: string) => string | undefined;
  /** Every number already given in the case, from any tab. */
  taken: (string | null | undefined)[];
};

export function useCaseFileEvidence(record: CaseRecord): CaseFileEvidence {
  const marksRaw = useSessionValue(evidenceMarksKey(record.id));
  const marks = React.useMemo(() => parseEvidenceMarks(marksRaw), [marksRaw]);
  const register = React.useMemo(() => {
    try {
      return documentsFile(record).documents.map((document) => ({
        ...document,
        evidenceNumber: marks[document.id] ?? document.evidenceNumber,
      }));
    } catch {
      return [];
    }
  }, [record, marks]);

  const targetFor = React.useCallback(
    (nodeId: string, title?: string): EvidenceTarget => {
      const baseId = caseFileBaseId(nodeId);
      const id = caseFileRegisterDocumentId(baseId);
      const document = id ? register.find((item) => item.id === id) : undefined;
      if (document) {
        return {
          key: document.id,
          title: title ?? document.title,
          number: document.evidenceNumber,
        };
      }
      const key = `casefile:${baseId}`;
      return { key, title: title ?? baseId, number: marks[key] ?? null };
    },
    [register, marks],
  );
  const exhibitFor = React.useCallback(
    (nodeId: string) => targetFor(nodeId).number ?? undefined,
    [targetFor],
  );
  const taken = React.useMemo(
    () => [...register.map((document) => document.evidenceNumber), ...Object.values(marks)],
    [register, marks],
  );
  return { targetFor, exhibitFor, taken };
}
