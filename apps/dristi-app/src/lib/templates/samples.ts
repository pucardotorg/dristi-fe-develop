/**
 * The templates the sandbox starts with: the court's sample order texts and statement
 * questions, and the one Additional details template every filer is given (TMP-13a),
 * which is the only one marked as a starter. Read lazily, by the sandbox, on its first
 * open.
 */

import { SAMPLE_DEPOSITION_SHORTCUTS } from "@/lib/employee/deposition-shortcuts";
import { SAMPLE_SHORTCUTS } from "@/lib/employee/order-shortcuts";
import { DEFAULT_FORMATS } from "@/lib/filing/details-formats";

import { templateText } from "./templates";
import type { Template } from "./types";

export function sampleTemplates(): Template[] {
  const orders = SAMPLE_SHORTCUTS.map((entry): Template => ({
    id: entry.id,
    place: "order",
    name: entry.name,
    html: entry.html ?? `<p>${entry.text}</p>`,
    text: entry.text,
    caseType: entry.caseType ?? "all",
  }));
  const statements = SAMPLE_DEPOSITION_SHORTCUTS.map((entry): Template => ({
    id: entry.id,
    place: "statement",
    name: entry.name,
    html: entry.html,
    text: entry.text,
    caseType: entry.caseType ?? "all",
  }));
  const details = DEFAULT_FORMATS.map((format): Template => ({
    id: format.id,
    place: "additional-details",
    name: format.name,
    html: format.html,
    text: templateText(format.html),
    caseType: "s138",
    starter: true,
    mappings: format.mappings,
  }));
  return [...orders, ...statements, ...details];
}
