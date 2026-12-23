import type { FiledCase } from "./registries";

/**
 * The filed cases a search finds, by case number or party name. `shown` turns stored text
 * into what this court's screens show, so a person can type what they read on the page.
 */
export function matchFiledCases(
  cases: readonly FiledCase[],
  query: string,
  shown: (text: string) => string,
): FiledCase[] {
  const wanted = query.trim().toLowerCase();
  return cases.filter((c) =>
    [c.caseNumber, c.title].some((text) => shown(text).toLowerCase().includes(wanted)),
  );
}
