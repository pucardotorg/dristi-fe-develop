/**
 * Formats for "Any additional details", set up on Configurations the way the magistrate's
 * order templates are, and offered to the filer as a starting text.
 *
 * A format is formatted text with `[variables]` in it. Each variable is **mapped** to an
 * e-filing field (`detail-fields.ts`), or left for the filer to write. A variable named
 * after a field maps to it without being told; a mapping set on Configurations wins over
 * the name. When the filer starts from a format, every mapped variable is written into
 * their text as its field (`[Drawer]` mapped to Accused Name becomes `[Accused Name]`),
 * so the filing side only ever deals in field names, and the rest stay blanks to write.
 *
 * Formats are the person's Additional details templates (`lib/templates`), read and
 * written through its store, so Settings › Templates, the filing box and bulk filing
 * share one list.
 */

import {
  deleteTemplate,
  readTemplates,
  saveTemplate,
  saveTemplates,
  subscribeToTemplates,
} from "@/lib/templates/store";
import { templateText, templatesIn } from "@/lib/templates/templates";
import type { Template, TemplateCaseType } from "@/lib/templates/types";

import { DETAILS_FORMAT, detailField, type DetailField } from "./detail-fields";

/** The mapping that says: no field — the filer writes this one. */
export const FILER_WRITES = "__filer";

export type DetailsFormat = {
  id: string;
  name: string;
  html: string;
  /** Variable name → field name, or `FILER_WRITES`. Absent: matched by name. */
  mappings: Record<string, string>;
  /**
   * The format a filing starts with: an empty box that has never had a format is
   * generated from it when the section opens, and a bulk upload offers it first. At most
   * one format is the default; with none, the filer chooses.
   */
  isDefault?: boolean;
  /** The case types it is offered in (TMP-12); absent on a format made before templates had one. */
  caseType?: TemplateCaseType;
};

export const DEFAULT_FORMATS: readonly DetailsFormat[] = Object.freeze([
  { id: "s138-facts", name: "§138 facts of the case", html: DETAILS_FORMAT, mappings: {} },
]);

/** The field a variable stands for in this format; undefined when the filer writes it. */
export function mappedField(format: DetailsFormat, variable: string): DetailField | undefined {
  const mapping = format.mappings[variable];
  if (mapping === FILER_WRITES) return undefined;
  if (mapping) return detailField(mapping);
  return detailField(variable);
}

/** Whether the variable's mapping was set by hand rather than matched by its name. */
export function mappedByHand(format: DetailsFormat, variable: string): boolean {
  return variable in format.mappings;
}

/** The format as the filer's starting text: mapped variables become their fields. */
export function formatForFiler(format: DetailsFormat): string {
  return format.html.replace(
    /(^|>)([^<]*)/g,
    (_, open: string, text: string) =>
      open +
      text.replace(/\[([^\]\n]+)\]/g, (whole, name: string) => {
        const field = mappedField(format, name);
        return field ? `[${field.name}]` : whole;
      }),
  );
}

/* ─────────────── Store: the Additional details templates (lib/templates) ─────────────── */

const NO_FORMATS: readonly DetailsFormat[] = Object.freeze([]);
let cachedFrom: readonly Template[] | null = null;
let cached: readonly DetailsFormat[] = NO_FORMATS;

const toFormat = (template: Template): DetailsFormat => ({
  id: template.id,
  name: template.name,
  html: template.html,
  mappings: template.mappings ?? {},
  isDefault: template.isDefault,
  caseType: template.caseType,
});

function toTemplate(format: DetailsFormat, existing: Template | undefined): Template {
  return {
    ...existing,
    id: format.id,
    place: "additional-details",
    name: format.name,
    html: format.html,
    text: templateText(format.html),
    caseType: format.caseType ?? existing?.caseType ?? "s138",
    mappings: format.mappings,
    isDefault: format.isDefault,
  };
}

export function subscribeToDetailsFormats(listener: () => void): () => void {
  return subscribeToTemplates(listener);
}

/** The person's Additional details templates, as formats; the same array until one changes. */
export function readDetailsFormats(): readonly DetailsFormat[] {
  const { templates } = readTemplates();
  if (templates !== cachedFrom) {
    cachedFrom = templates;
    cached = templatesIn(templates, "additional-details").map(toFormat);
  }
  return cached;
}

/** What the server rendered, and what hydration must agree with: nothing until loaded. */
export function serverDetailsFormats(): readonly DetailsFormat[] {
  return NO_FORMATS;
}

export function saveDetailsFormat(format: DetailsFormat): void {
  const existing = readTemplates().templates.find((template) => template.id === format.id);
  void saveTemplate(toTemplate(format, existing));
}

/** The default format, if one is set. */
export function defaultFormat(list: readonly DetailsFormat[]): DetailsFormat | undefined {
  return list.find((f) => f.isDefault);
}

/** Make one format the default, or none (`null`). */
export function setDefaultFormat(id: string | null): void {
  void saveTemplates(
    templatesIn(readTemplates().templates, "additional-details").map((template) => ({
      ...template,
      isDefault: template.id === id,
    })),
  );
}

export function removeDetailsFormat(id: string): void {
  void deleteTemplate(id);
}
