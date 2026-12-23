/**
 * What the screens beside the case file need from its tree (`caseFileTree`): which
 * document each place shows, whether an order can be linked to it, and the sections a
 * download keeps. The tree's own format stays in `case-file-format.ts`.
 */
import { caseFileBaseId } from "./case-file-format";
import { isCaseFileFolder, type CaseFileNode } from "./case-file";
import type { CaseFileCategory, CaseFileDocument } from "./types";

/**
 * case-file.md §1.1: an order can be linked to the complaint, original filing documents,
 * vakalatnamas, affidavits, applications, recorded statements, processes, bail bonds,
 * payment receipts, other documents and exhibits. Never the synopsis, another order,
 * the judgment or a Roznama. Exhibits are documents of these categories shown again.
 */
const ORDER_LINKABLE: ReadonlySet<CaseFileCategory> = new Set<CaseFileCategory>([
  "complaint",
  "original-filing",
  "vakalatnamas",
  "affidavits",
  "applications",
  "recorded-statements",
  "processes",
  "bail-bonds",
  "payment-receipts",
  "other-documents",
]);

/** §1.1: whether documents in this category can be linked to an order. */
export function isOrderLinkableCategory(category: string): boolean {
  return (ORDER_LINKABLE as ReadonlySet<string>).has(category);
}

/**
 * Whether an order can be linked to this document. One shown only under another (an
 * application's attachment or objection, a process's execution report) is reached
 * through that one and is not linked directly.
 */
export function isOrderLinkableDocument(doc: CaseFileDocument): boolean {
  return (
    isOrderLinkableCategory(doc.category) && !doc.submittedWith && !doc.objectsTo && !doc.reportOn
  );
}

/** The tree with each place's document and §1.1 link rule filled in. */
export function placeCaseFileDocuments(
  nodes: CaseFileNode[],
  documents: CaseFileDocument[],
): CaseFileNode[] {
  const byId = new Map(documents.map((doc) => [doc.id, doc]));
  function place(node: CaseFileNode): CaseFileNode {
    const children = node.children?.map(place);
    if (isCaseFileFolder(node)) return { ...node, children };
    const doc = byId.get(caseFileBaseId(node.id));
    return {
      ...node,
      children,
      documentId: doc?.id ?? caseFileBaseId(node.id),
      linkable: doc ? isOrderLinkableDocument(doc) : false,
    };
  }
  return nodes.map(place);
}

/** Every place that shows a document, in reading order, at any depth. */
export function flattenDocuments(nodes: CaseFileNode[]): CaseFileNode[] {
  const out: CaseFileNode[] = [];
  for (const node of nodes) {
    if (!isCaseFileFolder(node)) out.push(node);
    if (node.children) out.push(...flattenDocuments(node.children));
  }
  return out;
}

/** The first place that shows this document. */
export function findDocument(nodes: CaseFileNode[], documentId: string): CaseFileNode | undefined {
  return flattenDocuments(nodes).find((node) => caseFileBaseId(node.id) === documentId);
}

/**
 * The sections and sub-sections a download keeps (CFL-11), by id. A section kept whole
 * keeps everything in it; one whose sub-sections are picked keeps only those. Nothing is
 * renumbered (CFL-12): what is left out leaves a gap.
 */
export function pickCaseFileParts(nodes: CaseFileNode[], ids: readonly string[]): CaseFileNode[] {
  const picked = new Set(ids);
  return nodes.flatMap((node) => {
    if (picked.has(node.id)) return [node];
    if (!isCaseFileFolder(node) || !node.children) return [];
    const parts = node.children.filter((child) => isCaseFileFolder(child) && picked.has(child.id));
    return parts.length > 0 ? [{ ...node, children: parts }] : [];
  });
}
