import { buildCasesHref, type CasesQuery } from "./query";

/** How long search waits for the typing to stop before it writes the URL. */
export const SEARCH_WAIT_MS = 250;

type Navigate = (href: string) => void;

export type CasesQueryNavigator = {
  /** The page has loaded with this query. */
  sync: (query: CasesQuery) => void;
  /** Change the filters now, taking any search still waiting along. */
  go: (patch: Partial<CasesQuery>, navigate: Navigate) => void;
  /** Change the search once the typing stops. */
  searchSoon: (search: string, navigate: Navigate) => void;
  /** Drop a search still waiting. */
  cancel: () => void;
};

/**
 * Turns filter and search changes into cases URLs, one at a time.
 *
 * It remembers the query the page is heading to, not the one last loaded: a search waits
 * for the typing to stop and a page takes a moment to load, so building a URL from the
 * loaded query would bring back filters cleared in between.
 */
export function createCasesQueryNavigator(initial: CasesQuery): CasesQueryNavigator {
  let target = initial;
  let waiting: ReturnType<typeof setTimeout> | undefined;

  function cancel() {
    clearTimeout(waiting);
    waiting = undefined;
  }

  function go(patch: Partial<CasesQuery>, navigate: Navigate) {
    cancel();
    const href = buildCasesHref(target, patch);
    target = { ...target, ...patch };
    navigate(href);
  }

  return {
    sync(query) {
      target = waiting === undefined ? query : { ...query, search: target.search };
    },
    go,
    searchSoon(search, navigate) {
      cancel();
      target = { ...target, search };
      waiting = setTimeout(() => go({ search }, navigate), SEARCH_WAIT_MS);
    },
    cancel,
  };
}
