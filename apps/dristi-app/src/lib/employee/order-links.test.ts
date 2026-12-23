import assert from "node:assert/strict";
import { test } from "node:test";

import { caseFileTree } from "@/lib/cases/case-file-format";
import { flattenDocuments, placeCaseFileDocuments } from "@/lib/cases/case-file-places";
import type { CaseFileDocument } from "@/lib/cases/types";

import { canLinkToOrder, isLinkableSection, linksForType } from "./order-links";

test("an order links only to the §1.1 categories", () => {
  for (const linkable of [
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
  ]) {
    assert.equal(isLinkableSection(linkable), true, linkable);
  }
  for (const never of ["synopsis", "orders", "judgment", "roznamas", "no-such-section"]) {
    assert.equal(isLinkableSection(never), false, never);
  }
});

test("what sits under an application is reached through it, not linked directly", () => {
  const documents: CaseFileDocument[] = [
    { id: "app", category: "applications", name: "Bail - CMP/1/2025", href: "/a.pdf" },
    {
      id: "attached",
      category: "applications",
      name: "Document attached: Surety",
      href: "/a.pdf",
      submittedWith: "app",
    },
    {
      id: "order",
      category: "orders",
      name: "Order: Bail - 2 January 2025",
      href: "/o.pdf",
      linkedTo: ["app"],
    },
  ];
  const tree = caseFileTree(
    "kerala",
    documents,
    () => undefined,
    (key) => key,
  );
  const places = flattenDocuments(placeCaseFileDocuments(tree, documents));
  const linkable = (id: string) =>
    places.filter((node) => node.documentId === id).map((node) => canLinkToOrder(node));
  assert.deepEqual(linkable("app"), [true]);
  assert.deepEqual(linkable("attached"), [false]);
  assert.deepEqual(linkable("order"), [false, false]);
});

test("an order type that carries no links drops them all", () => {
  assert.deepEqual(linksForType(["a", "b"], false), []);
  assert.deepEqual(linksForType(["a", "b"], true), ["a", "b"]);
});
