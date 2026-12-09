/**
 * A template: text a person saves once and inserts where they type (templates PRD v2.8).
 * One record for every place templates are used, so Settings, the order screen's window
 * and the filing box all read the same list.
 */

/** Where a template is used. The tab it lives under in Settings; a person never picks it (TMP-14). */
export type TemplatePlace = "order" | "statement" | "additional-details";

/** The case types a template applies to: all of them, or one (TMP-09). */
export type TemplateCaseType = "all" | "s138" | "pss25";

export type Template = {
  id: string;
  place: TemplatePlace;
  /** What the person calls it up by; in an order or a statement, typed after `/` (TMP-15). */
  name: string;
  /** The text as formatted. */
  html: string;
  /** The same words, plain, for lists and search. */
  text: string;
  /** Variables only in a template for one case type (TMP-11). */
  caseType: TemplateCaseType;
  /** Copied from a starter every new person is given (TMP-13a); theirs to change. */
  starter?: boolean;
  /** Additional details only: variable → e-filing field name, or the filer writes it. */
  mappings?: Record<string, string>;
  /** Additional details only: the one an empty filing box starts from. At most one. */
  isDefault?: boolean;
  /**
   * When it was made, as an ISO timestamp, so the newest can come first (stakeholder
   * review, 9 Dec 2026). Absent on starters and on templates made before it existed.
   */
  createdAt?: string;
};

/** How Settings › Templates orders its list: newest first, or by name. */
export type TemplateSort = "newest" | "name";
