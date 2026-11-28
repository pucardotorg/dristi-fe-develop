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
 * Formats are kept in this browser (`localStorage`), like the order shortcuts — not
 * shared with the court, and lost with the browser's site data. A shared list is the
 * backend's to hold (MDMS, as for order templates).
 */

import { plainText } from "@/lib/rich-text/plain-text";

import { DETAILS_FORMAT, bracketsIn, detailField, type DetailField } from "./detail-fields";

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

/* ───────────────────────── The list and its editor ──────────────────────── */

/** The first words of a format, for the list (fix list A8: one simple list). */
export function formatPreview(format: DetailsFormat, max = 140): string {
  const words = plainText(format.html);
  return words.length > max ? `${words.slice(0, max).trimEnd()}…` : words;
}

/** The case details a format fills in, by field name, in the order they appear, once each. */
export function formatFieldNames(format: DetailsFormat): string[] {
  const names: string[] = [];
  for (const variable of bracketsIn(format.html)) {
    const field = mappedField(format, variable);
    if (field && !names.includes(field.name)) names.push(field.name);
  }
  return names;
}

/** The formats whose name or words hold the query, ignoring case and extra spaces. */
export function searchFormats(
  list: readonly DetailsFormat[],
  query: string,
): readonly DetailsFormat[] {
  const q = query.trim().toLowerCase().replace(/\s+/g, " ");
  if (!q) return list;
  return list.filter((f) => `${f.name} ${plainText(f.html)}`.toLowerCase().includes(q));
}

export type FormatProblem = "nameMissing" | "textMissing";

/** What stops a format being saved from the editor panel. */
export function formatProblems(format: DetailsFormat): FormatProblem[] {
  const problems: FormatProblem[] = [];
  if (!format.name.trim()) problems.push("nameMissing");
  if (!plainText(format.html)) problems.push("textMissing");
  return problems;
}

/**
 * The list with this format saved into it: added, or put in place of its old self. Made
 * the default, it takes that from any other; at most one format is the default.
 */
export function withFormat(list: readonly DetailsFormat[], format: DetailsFormat): DetailsFormat[] {
  const saved = { ...format, name: format.name.trim() };
  const next = list.some((f) => f.id === saved.id)
    ? list.map((f) => (f.id === saved.id ? saved : f))
    : [...list, saved];
  return saved.isDefault ? next.map((f) => ({ ...f, isDefault: f.id === saved.id })) : next;
}

/* ───────────────────────────── Store ───────────────────────────────── */

const KEY = "dristi.filing.details-formats";

let formats: readonly DetailsFormat[] = DEFAULT_FORMATS;
let restored = false;
const listeners = new Set<() => void>();

function isFormatList(value: unknown): value is DetailsFormat[] {
  return (
    Array.isArray(value) &&
    value.every(
      (f) =>
        f &&
        typeof f.id === "string" &&
        typeof f.name === "string" &&
        typeof f.html === "string" &&
        f.mappings &&
        typeof f.mappings === "object",
    )
  );
}

function restore(): void {
  if (restored || typeof window === "undefined") return;
  restored = true;
  try {
    const stored = JSON.parse(window.localStorage.getItem(KEY) ?? "null");
    if (isFormatList(stored)) formats = stored;
  } catch {
    // Private mode, cleared storage or a damaged value. The defaults stand.
  }
}

function write(next: readonly DetailsFormat[]): void {
  formats = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Blocked storage loses persistence, not the change — listeners still fire.
    }
  }
  for (const listener of listeners) listener();
}

/** A change made on Configurations in another tab: read it again and tell this tab. */
function onStorage(event: StorageEvent): void {
  if (event.key !== KEY) return;
  restored = false;
  formats = DEFAULT_FORMATS;
  restore();
  for (const listener of listeners) listener();
}

export function subscribeToDetailsFormats(listener: () => void): () => void {
  if (!listeners.size && typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size && typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

export function readDetailsFormats(): readonly DetailsFormat[] {
  restore();
  return formats;
}

/** What the server rendered, and what hydration must agree with. */
export function serverDetailsFormats(): readonly DetailsFormat[] {
  return DEFAULT_FORMATS;
}

export function saveDetailsFormat(format: DetailsFormat): void {
  write(withFormat(readDetailsFormats(), format));
}

/** The default format, if one is set. */
export function defaultFormat(list: readonly DetailsFormat[]): DetailsFormat | undefined {
  return list.find((f) => f.isDefault);
}

/** Make one format the default, or none (`null`). */
export function setDefaultFormat(id: string | null): void {
  write(readDetailsFormats().map((f) => ({ ...f, isDefault: f.id === id })));
}

export function removeDetailsFormat(id: string): void {
  write(readDetailsFormats().filter((f) => f.id !== id));
}

export function newFormatId(): string {
  return `format-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
