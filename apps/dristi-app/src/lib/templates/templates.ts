/**
 * What a list of templates means, as plain functions: which belong to a place, which a
 * case may use, whether a name is free, and search. Screens and the old per-place stores
 * (order shortcuts, statement shortcuts, additional details formats) share these.
 */

import { plainText } from "@/lib/rich-text/plain-text";

import type { Template, TemplateCaseType, TemplatePlace, TemplateSort } from "./types";

/** The places, in the order their tabs appear. */
export const TEMPLATE_PLACES: readonly TemplatePlace[] = [
  "order",
  "statement",
  "additional-details",
];

/** The templates used in one place, in the order they were added. */
export function templatesIn(list: readonly Template[], place: TemplatePlace): Template[] {
  return list.filter((template) => template.place === place);
}

/**
 * One list for several places, without tabs (Abhiram, 2026-12-01): grouped by place in the
 * order given, each place's templates in their own order.
 */
/**
 * The places a list shows once filtered by “Used in” (owner, 2026-12-01): the ones picked,
 * in the list's own order; nothing picked shows them all.
 */
export function placesShown(
  places: readonly TemplatePlace[],
  picked: readonly TemplatePlace[],
): TemplatePlace[] {
  return picked.length === 0 ? [...places] : places.filter((place) => picked.includes(place));
}

export function templatesInPlaces(
  list: readonly Template[],
  places: readonly TemplatePlace[],
): Template[] {
  return places.flatMap((place) => templatesIn(list, place));
}

/**
 * The templates whose “Applies to” is one of those picked; nothing picked keeps them all.
 * It filters by the column as shown, so “All case types” is its own choice.
 */
export function templatesForCaseTypes(
  list: readonly Template[],
  picked: readonly TemplateCaseType[],
): Template[] {
  return picked.length === 0
    ? [...list]
    : list.filter((template) => picked.includes(template.caseType));
}

/**
 * The list in the order asked for. Newest first puts dated templates first, newest at the
 * top, and keeps the rest (starters, older records) in their own order after them, so a
 * template just made is never lost down the list (stakeholder review, 9 Dec 2026).
 */
export function sortTemplates(list: readonly Template[], sort: TemplateSort): Template[] {
  if (sort === "name") {
    return [...list].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
    );
  }
  const dated = list
    .filter((template) => template.createdAt)
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  return [...dated, ...list.filter((template) => !template.createdAt)];
}

/** A template is offered only in a case whose type is in its scope (TMP-12). */
export function fitsCaseType(
  template: Partial<Pick<Template, "caseType">>,
  caseType: Exclude<TemplateCaseType, "all">,
): boolean {
  return (template.caseType ?? "all") === "all" || template.caseType === caseType;
}

/** Variables only in a template for one case type (TMP-11). */
export function canHaveVariables(caseType: TemplateCaseType): boolean {
  return caseType !== "all";
}

/**
 * Another template in the same place already has this name, ignoring case and spaces at
 * the ends. Two would shadow each other when one is called up by typing its name, so two
 * that are never offered in the same case may share one: the court's text for each type.
 */
export function templateNameTaken(
  list: readonly Template[],
  place: TemplatePlace,
  name: string,
  exceptId?: string,
  caseType: TemplateCaseType = "all",
): boolean {
  const wanted = name.trim().toLowerCase();
  return list.some(
    (template) =>
      template.place === place &&
      template.id !== exceptId &&
      (caseType === "all" || fitsCaseType(template, caseType)) &&
      template.name.trim().toLowerCase() === wanted,
  );
}

/** The templates whose name or words contain the query, ignoring case. */
export function searchTemplates(list: readonly Template[], query: string): Template[] {
  const wanted = query.trim().toLowerCase();
  if (!wanted) return [...list];
  return list.filter(
    (template) =>
      template.name.toLowerCase().includes(wanted) || template.text.toLowerCase().includes(wanted),
  );
}

/** A new id for a template made on this device. */
export function newTemplateId(): string {
  return `template-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/** The plain words of a template's formatted text. */
export function templateText(html: string): string {
  return plainText(html);
}

/**
 * A template's first words, for a list: its text without the heading it opens with
 * (“Facts of the case”), and with each `[variable]` read as its plain name.
 */
export function templatePreview(html: string): string {
  const withoutHeading = html.replace(
    /^\s*<(p|div|h[1-6])>\s*<(strong|b)>[^<]*<\/\2>\s*<\/\1>/i,
    "",
  );
  return plainText(withoutHeading).replace(/\[([^\]\n]+)\]/g, "$1");
}
