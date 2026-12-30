import { buildCasesHref, type CasesQuery } from "./query";

/** How long search waits for the typing to stop before it writes the URL. */
export const SEARCH_WAIT_MS = 250;

type Navigate = (href: string) => void;

export type CasesQueryNavigator = {
  /** The page has loaded with this query. Calls `showSearch` if the search box must change. */
  sync: (query: CasesQuery, showSearch: (search: string) => void) => void;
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
    sync(query, showSearch) {
      /* Text typed since is newer than the page. The URL also drops outer spaces, so
         "raj " loads as "raj": keep the space the next word needs. */
      const keepTyped = waiting !== undefined || query.search === target.search.trim();
      target = keepTyped ? { ...query, search: target.search } : query;
      if (!keepTyped) showSearch(query.search);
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
