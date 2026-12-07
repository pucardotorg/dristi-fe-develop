/**
 * Group a case's correction defects by the section they sit in, for the correction
 * screen's section rail. Documents go under one "Documents" group whatever their
 * backend section; field defects group by their section id. Pure, so it is tested without
 * a renderer.
 */

import type { CorrectionDefect, Corrections } from "./data/repository";

/** Backend section ids (`scrutiny/ports.py` `SECTIONS`) → the label the rail shows. */
const SECTION_LABEL: Record<string, string> = {
  LIT: "Litigant",
  ADV: "Advocate",
  ACC: "Accused",
  CHQ: "Cheque details",
  LDN: "Legal demand notice",
  JUR: "Jurisdiction & limitation",
  PRY: "Prayer",
  WIT: "Witnesses",
  DCM: "Documents",
};

/** The documents group's key, used for every document defect regardless of its section. */
const DOCUMENTS = "DCM";

/** Display order; sections not listed fall to the end, in first-seen order. */
const ORDER = ["LIT", "ADV", "ACC", "CHQ", "LDN", "JUR", "PRY", "WIT", DOCUMENTS];

export type CorrectionSection = {
  /** The section key (a backend section id, or `DCM` for documents). */
  id: string;
  label: string;
  defects: CorrectionDefect[];
};

export function correctionSections(corrections: Corrections): CorrectionSection[] {
  const byKey = new Map<string, CorrectionDefect[]>();
  const keyOf = (defect: CorrectionDefect) =>
    defect.kind === "document" ? DOCUMENTS : defect.section || "OTHER";

  for (const defect of [...corrections.flags, ...corrections.documentIssues]) {
    const key = keyOf(defect);
    byKey.set(key, [...(byKey.get(key) ?? []), defect]);
  }

  const rank = (key: string) => {
    const at = ORDER.indexOf(key);
    return at < 0 ? ORDER.length : at;
  };
  return [...byKey.keys()]
    .sort((a, b) => rank(a) - rank(b))
    .map((key) => ({ id: key, label: SECTION_LABEL[key] ?? key, defects: byKey.get(key) ?? [] }));
}
