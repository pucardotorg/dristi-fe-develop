/**
 * How many accused a line names in full before the rest fold into "and N others".
 *
 * Up to `SHOW_ALL_UP_TO` names read as one line, so they are all shown. Past that, the
 * first `NAMED_WHEN_FOLDED` are named (the person served first, as the data orders
 * them) and the rest open from "and N others" (owner, 2026-11-26).
 */
export const SHOW_ALL_UP_TO = 4;
export const NAMED_WHEN_FOLDED = 3;

export type FoldedNames = { named: string[]; others: string[] };

export function foldNames(names: readonly string[]): FoldedNames {
  if (names.length <= SHOW_ALL_UP_TO) return { named: [...names], others: [] };
  return { named: names.slice(0, NAMED_WHEN_FOLDED), others: names.slice(NAMED_WHEN_FOLDED) };
}

/** A case title's "… and 1 other" / "… and 6 others" tail, and the title before it. */
export function splitOthersTail(title: string): { lead: string; count: number } | null {
  const match = / and (\d+) others?$/.exec(title);
  if (!match) return null;
  return { lead: title.slice(0, match.index), count: Number(match[1]) };
}
