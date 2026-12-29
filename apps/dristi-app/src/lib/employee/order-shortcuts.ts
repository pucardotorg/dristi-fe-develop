/**
 * Typing shortcuts for the full-page order editor (owner, 2026-10-14): type `/` and a
 * shortcut's name, press Tab, and its text takes the place of what was typed.
 *
 * A name and the text it stands for — no workflow: a shortcut saves typing and says
 * nothing the typist did not choose. The order items with workflows stay the catalogue's
 * (`order-templates.ts`).
 *
 * **The text is formatted** (owner, 2026-10-16: "a much larger rich text field where I
 * can format text"): paragraphs, bold, lists. `html` carries the formatting, `text` the
 * same words plain for the list and the search. A one-line shortcut with no formatting
 * still lands inline, in the sentence being typed; anything else lands as its own
 * paragraphs. A `[…]` in the text is a blank the editor selects on insert, so the
 * typist types straight over it.
 *
 * It opens on the catalogue's own order items that carry no variables, worded as the
 * catalogue words them, and a set of longer orders modelled on §138 order sheets (see
 * `order-shortcut-samples.ts`). They are the person's order-text templates
 * (`lib/templates`), read through its store, so Settings › Templates and the order
 * screen's Templates window share one list.
 */

import { readTemplates, subscribeToTemplates } from "@/lib/templates/store";
import { templatesIn } from "@/lib/templates/templates";
import type { Template, TemplateCaseType } from "@/lib/templates/types";

import { FORMATTED_SAMPLE_SHORTCUTS } from "./order-shortcut-samples";
import { ORDER_TEMPLATES } from "./order-templates";

export type OrderShortcut = {
  id: string;
  name: string;
  /** The words, plain — what the list shows and what a one-line shortcut types. */
  text: string;
  /** The words as formatted. Absent on a shortcut saved before shortcuts had formatting. */
  html?: string;
  /** The case types it is for (TMP-09). Absent means all of them. */
  caseType?: TemplateCaseType;
};

/** The catalogue's variable-free order items. */
const CATALOGUE_SHORTCUTS: readonly OrderShortcut[] = ORDER_TEMPLATES.filter(
  (template) => template.botd && !template.botd.includes("["),
).flatMap((template): OrderShortcut[] => {
  const entry = { id: `sample-${template.id}`, name: template.label, text: template.botd };
  /* One that names the law is written once for each case type. */
  return template.pssBotd
    ? [
        { ...entry, caseType: "s138" },
        { ...entry, id: `${entry.id}-pss`, text: template.pssBotd, caseType: "pss25" },
      ]
    : [{ ...entry, caseType: "all" }];
});

/** The shortcuts a browser starts on: the catalogue's one-liners, then the longer orders. */
export const SAMPLE_SHORTCUTS: readonly OrderShortcut[] = Object.freeze([
  ...CATALOGUE_SHORTCUTS,
  ...FORMATTED_SAMPLE_SHORTCUTS,
]);

/**
 * What a shortcut puts in the order: one plain line goes in as text, at the caret;
 * anything with paragraphs or formatting goes in as its own blocks.
 */
export function shortcutInsertion(
  entry: OrderShortcut,
): { kind: "inline"; text: string } | { kind: "block"; html: string } {
  if (entry.html && isFormatted(entry.html)) {
    return { kind: "block", html: leadInParagraph(entry.html) };
  }
  return { kind: "inline", text: entry.text };
}

/**
 * The words typed on a shortcut's first line, before any paragraph or list, sit bare in
 * the editor's markup. Put in an order as they are, they run on from the paragraph above
 * with no gap; wrapped, they are a paragraph like the rest.
 */
export function leadInParagraph(html: string): string {
  const block = /<(p|div|ul|ol|table|h[1-6]|blockquote)[\s>]/i.exec(html);
  const cut = block ? block.index : html.length;
  const lead = html.slice(0, cut);
  if (!lead.replace(/<br\s*\/?>/gi, "").trim()) return html.slice(cut) || html;
  return `<p>${lead.replace(/(<br\s*\/?>)+$/i, "")}</p>${html.slice(cut)}`;
}

/**
 * Markup that is more than one plain line. The editor wraps even a plain line in a
 * `<div>` or ends it with a `<br>` now and then, so those alone do not count.
 */
export function isFormatted(html: string): boolean {
  const bare = html
    .trim()
    .replace(/^<(div|p)>/i, "")
    .replace(/<\/(div|p)>$/i, "")
    .replace(/<br\s*\/?>$/i, "");
  return /<[a-z]/i.test(bare);
}

const NONE: readonly OrderShortcut[] = Object.freeze([]);
let cachedFrom: readonly Template[] | null = null;
let cached: readonly OrderShortcut[] = NONE;

export function subscribeToOrderShortcuts(listener: () => void): () => void {
  return subscribeToTemplates(listener);
}

/** The person's order-text templates, as shortcuts; the same array until one changes. */
export function readOrderShortcuts(): readonly OrderShortcut[] {
  const { templates } = readTemplates();
  if (templates !== cachedFrom) {
    cachedFrom = templates;
    cached = templatesIn(templates, "order").map(({ id, name, text, html, caseType }) => ({
      id,
      name,
      text,
      html,
      caseType,
    }));
  }
  return cached;
}

/** What the server rendered, and what hydration must agree with: nothing until loaded. */
export function serverOrderShortcuts(): readonly OrderShortcut[] {
  return NONE;
}

/** The markup a shortcut opens with in the editor — its own, or its plain text escaped. */
export function shortcutHtml(entry: OrderShortcut): string {
  if (entry.html) return entry.html;
  return entry.text
    .split("\n")
    .map((line) => line.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"))
    .join("<br>");
}

/**
 * The order with a shortcut put in from the Shortcuts window's Insert. The caret is in
 * the window, not on the page, so it goes in at the end, as its own paragraph — on an
 * empty page, as the first.
 */
export function appendShortcut(
  body: { html: string; text: string },
  entry: OrderShortcut,
): { html: string; text: string } {
  const insertion = shortcutInsertion(entry);
  const html = insertion.kind === "block" ? insertion.html : `<p>${shortcutHtml(entry)}</p>`;
  const blank =
    !/<(table|li|hr|img)[\s>]/i.test(body.html) &&
    !body.html
      .replace(/<[^>]*>/g, "")
      .replace(/&nbsp;/g, " ")
      .trim();
  return blank
    ? { html, text: entry.text }
    : { html: `${body.html}${html}`, text: `${body.text}\n${entry.text}` };
}

/** A name already taken by another shortcut, ignoring case — two would shadow each other. */
export function shortcutNameTaken(
  list: readonly OrderShortcut[],
  name: string,
  except?: string,
): boolean {
  const wanted = name.trim().toLowerCase();
  return list.some((entry) => entry.id !== except && entry.name.trim().toLowerCase() === wanted);
}

/**
 * The shortcuts a `/` query names, best first: a name that starts with it, then one with
 * a word that starts with it, then one that merely contains it. The bare slash names them
 * all, in their own order — every name starts with nothing.
 */
export function matchOrderShortcuts(
  list: readonly OrderShortcut[],
  query: string,
): OrderShortcut[] {
  const wanted = query.trim().toLowerCase();
  const rank = (name: string) => {
    const lower = name.toLowerCase();
    if (lower.startsWith(wanted)) return 0;
    if (lower.split(/\s+/).some((word) => word.startsWith(wanted))) return 1;
    if (lower.includes(wanted)) return 2;
    return 3;
  };
  return list
    .map((entry) => ({ entry, rank: rank(entry.name) }))
    .filter((match) => match.rank < 3)
    .sort((a, b) => a.rank - b.rank)
    .map((match) => match.entry);
}
