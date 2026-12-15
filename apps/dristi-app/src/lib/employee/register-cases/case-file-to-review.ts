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
 * the document panel shows the real bundle. Each document carries the backend's
 * `document_id` as its `key`, which `openDocument` uses to stream the file content.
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

import type { RegistrationCaseFile } from "./types";

/**
 * Maps a backend group title to the design's `CaseGroupId` and icon.
 *
 * The backend titles vary — "Complainant 1", "Cheque Details", "Legal Demand Notice" —
 * so we match on lowercase keywords. A group that doesn't match any known pattern keeps
 * its backend title and gets a generic icon.
 */
type GroupMapping = { id: CaseGroupId; icon: LucideIcon; title: string };

const GROUP_PATTERNS: { test: (lower: string) => boolean; mapping: GroupMapping }[] = [
  {
    test: (s) => s.includes("complainant"),
    mapping: { id: "complainant", icon: UsersRoundIcon, title: "Complainant details" },
  },
  {
    test: (s) => s.includes("accused"),
    mapping: { id: "accused", icon: UsersRoundIcon, title: "Accused details" },
  },
  {
    test: (s) => s.includes("advocate"),
    mapping: { id: "advocates", icon: ScaleIcon, title: "Advocate details" },
  },
  {
    test: (s) => s.includes("cheque") || s.includes("check"),
    mapping: { id: "cheque", icon: BanknoteIcon, title: "Cheque details" },
  },
  {
    test: (s) => s.includes("debt") || s.includes("liability"),
    mapping: { id: "debt", icon: ReceiptIndianRupeeIcon, title: "Debt or liability details" },
  },
  {
    test: (s) => s.includes("demand notice") || s.includes("demand-notice"),
    mapping: { id: "demand-notice", icon: ScrollTextIcon, title: "Legal demand notice" },
  },
  {
    test: (s) => s.includes("delay") || s.includes("condonation"),
    mapping: {
      id: "delay-condonation",
      icon: ScaleIcon,
      title: "Delay condonation application",
    },
  },
  {
    test: (s) => s.includes("witness"),
    mapping: { id: "witnesses", icon: UserRoundCheckIcon, title: "Witness details" },
  },
  {
    test: (s) => s.includes("prayer") || s.includes("relief"),
    mapping: { id: "complaint", icon: FileTextIcon, title: "Prayer and relief" },
  },
  {
    test: (s) => s.includes("complaint") && !s.includes("complainant"),
    mapping: { id: "complaint", icon: FileTextIcon, title: "Complaint" },
  },
  {
    test: (s) => s.includes("payment") || s.includes("fee") || s.includes("receipt"),
    mapping: { id: "payment", icon: ReceiptIndianRupeeIcon, title: "Payment receipt" },
  },
  {
    test: (s) => s.includes("affidavit"),
    mapping: { id: "complaint", icon: FileTextIcon, title: "Affidavit" },
  },
];

function resolveGroup(backendTitle: string): { id: CaseGroupId; icon: LucideIcon; title: string } {
  const lower = backendTitle.toLowerCase();
  for (const pattern of GROUP_PATTERNS) {
    if (pattern.test(lower)) return { ...pattern.mapping, title: backendTitle };
  }
  return { id: backendTitle as CaseGroupId, icon: FileTextIcon, title: backendTitle };
}

export function registrationCaseFileToReview(caseFile: RegistrationCaseFile): CaseReview {
  const bundleDocs: CaseDocument[] = caseFile.bundle
    .filter((doc) => doc.id)
    .map((doc) => ({
      key: doc.id,
      label: doc.name,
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
        term: field.label as CaseFact["term"],
        value: field.value || undefined,
      }));

      const documents = !docsPlaced && bundleDocs.length > 0 ? bundleDocs : undefined;
      if (documents) docsPlaced = true;

      return {
        id: resolved.id,
        title: resolved.title,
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
