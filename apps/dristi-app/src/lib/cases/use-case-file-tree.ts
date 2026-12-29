"use client";

/**
 * A case's case file as a tree, for the screens beside the case's own Case file section
 * (the order screen's panel, the download). The same documents (`useCaseFile`) in the
 * same state format (`caseFileTree`), so every screen numbers the case file alike, with
 * each place's document filled in (`placeCaseFileDocuments`). Read-only and per screen:
 * other tabs need not see anything.
 */

import * as React from "react";
import { useTranslations } from "next-intl";

import { useCourt } from "@/components/court/court-provider";

import type { CaseFileNode } from "./case-file";
import { caseFileTree, type ExhibitFor } from "./case-file-format";
import { caseTypeIn, type CaseTypeCode } from "./case-type";
import { placeCaseFileDocuments } from "./case-file-places";
import { caseFileNamedFor } from "./documents";
import { useCaseFile, type CaseFileState } from "./use-case-file";

export type CaseFileTreeState = {
  status: CaseFileState["status"];
  /** Empty until `ready`. */
  tree: CaseFileNode[];
};

const NO_EXHIBITS: ExhibitFor = () => undefined;

/**
 * The tree for `caseId`. `exhibitFor` gives each document its exhibit number, once
 * marked (CFL-09, CFL-31); keep it stable, as the tree is rebuilt when it changes.
 */
export function useCaseFileTree(
  caseId: string,
  exhibitFor: ExhibitFor = NO_EXHIBITS,
  caseType?: CaseTypeCode,
): CaseFileTreeState {
  const t = useTranslations();
  const { court, profile } = useCourt();
  /* The papers as a case of this type names them, where the court hears the type. */
  const namedFor = caseTypeIn({ caseType }, profile.caseTypes);
  const state = useCaseFile(caseId);
  const documents = state.status === "ready" ? state.documents : undefined;
  const tree = React.useMemo(
    () =>
      documents
        ? placeCaseFileDocuments(
            caseFileTree(court, caseFileNamedFor(documents, namedFor), exhibitFor, (key, values) =>
              t(key, values),
            ),
            documents,
          )
        : [],
    [court, documents, namedFor, exhibitFor, t],
  );
  return { status: state.status, tree };
}

/**
 * The case file a screen has already loaded, for something deep inside it that shows a
 * document from it (the order history beside an order). Absent outside one.
 */
export const CaseFileTreeContext = React.createContext<CaseFileTreeState | null>(null);
