/**
 * Maps the backend's `RegistrationCaseFile` into the `CaseReview` shape the designed
 * case-file component (`register-case-file.tsx`) renders.
 *
 * The designed UI was built against the sandbox's `CaseReview` model; the backend returns
 * a flatter `RegistrationCaseFile`. This bridge lets the integration use the designed UI
 * without touching either the design component or the backend contract.
 *
 * Fields `CaseFileView` does not read (`caseNumber`, `court`, `amount`, etc.) carry empty
 * placeholders — the view only consumes `sections` via `caseFileGroups` and `caseBundleFor`.
 *
 * Bundle documents are attached to the first group so `caseBundleFor` can find them and
 * the document panel shows the real bundle. An upload's `key` is the backend's document
 * id, which `openDocument` streams; the generated complaint and affidavit are pages of the
 * one PDF `getComplaintPdf` returns.
 */

import {
  BanknoteIcon,
  FileTextIcon,
  ReceiptIndianRupeeIcon,
  ScaleIcon,
  ScrollTextIcon,
  UserRoundCheckIcon,
  UsersRoundIcon,
  type LucideIcon,
} from "lucide-react";

import type {
  CaseDocument,
  CaseFact,
  CaseGroup,
  CaseGroupId,
  CaseReview,
  CaseSection,
} from "@/lib/employee/case-review";

import type { RegistrationCaseFile, RegistrationFileDoc, RegistrationFileSection } from "./types";

/**
 * Maps a backend group title to the design's `CaseGroupId` and icon.
 *
 * The backend titles a group after its section ("Prayer", "Jurisdiction and limitation")
 * or its numbered record ("Complainant 1", "Notice 2"), so we match on lowercase keywords.
 * The id decides where the group sorts and how its rows are chunked; several groups can
 * share one, so each also carries the backend's own id as its `key`.
 */
type GroupMapping = { id: CaseGroupId; icon: LucideIcon };

/** First match wins. */
const GROUP_PATTERNS: { words: string[]; mapping: GroupMapping }[] = [
  { words: ["complainant"], mapping: { id: "complainant", icon: UsersRoundIcon } },
  { words: ["accused"], mapping: { id: "accused", icon: UsersRoundIcon } },
  { words: ["advocate"], mapping: { id: "advocates", icon: ScaleIcon } },
  {
    words: ["cheque", "check", "mandate", "failed debit"],
    mapping: { id: "cheque", icon: BanknoteIcon },
  },
  { words: ["debt", "liability"], mapping: { id: "debt", icon: ReceiptIndianRupeeIcon } },
  { words: ["notice"], mapping: { id: "demand-notice", icon: ScrollTextIcon } },
  {
    words: ["delay", "condonation", "limitation", "jurisdiction"],
    mapping: { id: "delay-condonation", icon: ScaleIcon },
  },
  { words: ["witness"], mapping: { id: "witnesses", icon: UserRoundCheckIcon } },
  {
    words: ["prayer", "relief", "complaint", "affidavit"],
    mapping: { id: "complaint", icon: FileTextIcon },
  },
  {
    words: ["payment", "fee", "receipt"],
    mapping: { id: "payment", icon: ReceiptIndianRupeeIcon },
  },
];

/** A title nothing matches sorts with the complaint's other details. */
const OTHER_GROUP: GroupMapping = { id: "complaint", icon: FileTextIcon };

function resolveGroup(backendTitle: string): GroupMapping {
  const lower = backendTitle.toLowerCase();
  const match = GROUP_PATTERNS.find(({ words }) => words.some((word) => lower.includes(word)));
  return match?.mapping ?? OTHER_GROUP;
}

/** A generated document has no case document id, so its bundle number names it. */
export function registrationDocumentKey(doc: RegistrationFileDoc): string {
  return doc.id || `generated-${doc.no}`;
}

/**
 * Each document's name, told apart where the bundle holds two of the same ("Identity
 * proof"): by the group whose fields were read from it, and by a number where that does
 * not settle it. Done here because every document sits in the first group, so the case
 * file's own suffix would name that group for all of them.
 */
function documentLabels(docs: RegistrationFileDoc[], sections: RegistrationFileSection[]) {
  const citedBy = new Map<string, string>();
  for (const group of sections.flatMap((section) => section.groups)) {
    for (const { sourceDocumentId } of group.fields) {
      if (sourceDocumentId && !citedBy.has(sourceDocumentId)) {
        citedBy.set(sourceDocumentId, group.title);
      }
    }
  }

  const named = docs.map((doc) => {
    const owner = citedBy.get(doc.id);
    const shared = docs.filter((other) => other.name === doc.name).length > 1;
    return shared && owner ? `${doc.name} — ${owner}` : doc.name;
  });
  return named.map((label, index) => {
    if (named.indexOf(label) === named.lastIndexOf(label)) return label;
    return `${label} (${named.slice(0, index + 1).filter((other) => other === label).length})`;
  });
}

export function registrationCaseFileToReview(caseFile: RegistrationCaseFile): CaseReview {
  const shown = caseFile.bundle.filter((doc) => doc.id || doc.generated);
  const labels = documentLabels(shown, caseFile.sections);
  const bundleDocs: CaseDocument[] = shown.map((doc, index) => ({
    key: registrationDocumentKey(doc),
    page: doc.page,
    label: labels[index],
    state: "filed" as const,
    kind: "letter" as const,
  }));

  let docsPlaced = false;
  const sections: CaseSection[] = caseFile.sections.map((section) => ({
    id: section.id,
    title: section.title,
    groups: section.groups.map((group): CaseGroup => {
      const resolved = resolveGroup(group.title);
      const facts: CaseFact[] = group.fields.map((field) => ({
        term: field.label,
        value: field.value || undefined,
      }));

      const documents = !docsPlaced && bundleDocs.length > 0 ? bundleDocs : undefined;
      if (documents) docsPlaced = true;

      return {
        id: resolved.id,
        key: group.id,
        title: group.title,
        icon: resolved.icon,
        facts,
        documents,
      };
    }),
  }));

  return {
    id: "",
    caseNumber: "",
    title: "",
    daysSinceSubmitted: 0,
    submittedOn: "",
    submittedOnLabel: "",
    court: "",
    amount: "",
    sections,
  };
}
