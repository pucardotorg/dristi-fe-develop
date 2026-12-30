"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";

import { useCourt } from "@/components/court/court-provider";
import { showsCaseType } from "@/lib/cases/case-type";
import type { CasesQuery } from "@/lib/cases/query";
import { createCasesQueryNavigator } from "@/lib/cases/query-navigator";

/**
 * Search and court changes write the URL. Crossing from the landing
 * onto a folder page (or back) is a real navigation so Back returns to the
 * landing. Court is a landing Select — a folder URL keeps it.
 */
export function useCasesNavigation(query: CasesQuery) {
  const router = useRouter();
  const pathname = usePathname();
  const [search, setSearch] = React.useState(query.search);
  const pushed = React.useRef(query.search);
  const [navigator] = React.useState(() => createCasesQueryNavigator(query));

  React.useEffect(() => navigator.sync(query), [navigator, query]);
  /* A search still waiting must not pull the person back here after they leave. */
  React.useEffect(() => () => navigator.cancel(), [navigator]);

  React.useEffect(() => {
    if (query.search !== pushed.current) {
      pushed.current = query.search;
      setSearch(query.search);
    }
  }, [query.search]);

  /* A court that hears one case type has no type to filter by, so a type in a link from
     another court is dropped rather than emptying the list. */
  const typed = showsCaseType(useCourt().profile.caseTypes);
  const effective = React.useMemo<CasesQuery>(
    () => ({ ...query, search, type: typed ? query.type : [] }),
    [query, search, typed],
  );

  const goTo = React.useCallback(
    (href: string) => {
      const nextPath = href.split("?")[0];
      if (nextPath !== pathname) {
        router.push(href, { scroll: false });
        return;
      }
      router.replace(href, { scroll: false });
    },
    [pathname, router],
  );

  const go = React.useCallback(
    (patch: Partial<CasesQuery>) => {
      /* The box follows a cleared search at once; the URL may never have held it. */
      if (patch.search !== undefined) {
        setSearch(patch.search);
        pushed.current = patch.search;
      }
      navigator.go(typed ? patch : { ...patch, type: [] }, goTo);
    },
    [goTo, navigator, typed],
  );

  function onSearchChange(value: string) {
    setSearch(value);
    pushed.current = value;
    navigator.searchSoon(value, goTo);
  }

  return { search, effective, go, onSearchChange };
}
