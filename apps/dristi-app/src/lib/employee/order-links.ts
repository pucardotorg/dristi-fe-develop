/**
 * What an order can be linked to in the case file (`case-file.md` §1.1). The rule itself
 * is the case file's (`case-file-places.ts`); each place in the tree carries it as
 * `linkable` (`placeCaseFileDocuments`).
 */
import type { CaseFileNode } from "@/lib/cases/case-file";
import { isOrderLinkableCategory } from "@/lib/cases/case-file-places";

/** Whether documents in this case-file section (its category) can be linked to an order. */
export function isLinkableSection(category: string): boolean {
  return isOrderLinkableCategory(category);
}

/** Whether this place in the case file can be linked to an order. */
export function canLinkToOrder(node: CaseFileNode): boolean {
  return node.linkable === true;
}

/**
 * The links an order keeps when its type changes: none on the state's alternative type
 * (a Roznama carries no links, order-types `OTY-06`), every one on a regular order.
 */
export function linksForType(links: readonly string[], carriesLinks: boolean): readonly string[] {
  return carriesLinks ? links : [];
}
