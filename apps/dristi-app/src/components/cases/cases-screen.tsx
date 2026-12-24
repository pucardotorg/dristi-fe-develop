"use client";

import { PAGE_TITLE } from "@/components/shell/page-frame";
import { SIDE_PANEL_PUSH } from "@/components/ui/side-panel";
import { useMediaQuery } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";
import * as React from "react";

import { currentPage, startJoinHandoff } from "@/lib/join/handoff";
import { useJoinResume } from "@/lib/join/use-join-resume";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  BookmarkIcon,
  SearchXIcon,
  FolderOpenIcon,
  SearchIcon,
  Share2Icon,
  UserPlusIcon,
} from "lucide-react";

import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { PageOutcome } from "@/components/feedback";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { Toggle } from "@/components/ui/toggle";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  buildCasesHref,
  clearedFilters,
  countCasesByView,
  isNarrowed,
  selectCases,
  summariseCases,
  type CaseStatus,
  type CasesQuery,
  type CasesView,
} from "@/lib/cases/query";
import { partiesLabel, type CaseRecord } from "@/lib/cases/types";
import { useCourt } from "@/components/court/court-provider";
import { ShareDialog } from "@/components/access/share-dialog";
import { type AccessCase } from "@/lib/access/content";
import { AdvocateJoinCaseDialog } from "@/components/advocate/join-case-dialog";
import { advJoinPage } from "@/lib/advocate/content";
import { pick } from "@/lib/onboarding/content";
import { useLocale } from "@/components/shell/locale";
import { useProfile } from "@/components/shell/profile";

import { CasesFiltersButton, CasesAppliedFilters } from "./cases-filters";
import { CasePeekPushRegion } from "./case-peek";
import {
  CASES_CARDS_ONLY,
  CASES_FINE_TABLE_QUERY,
  CASES_LANDSCAPE_QUERY,
  CASES_LIST_CONTAINER,
  CASES_TABLE_FRAME,
  CASES_TABLE_ONLY,
  CASES_TABLE_ROOM_REM,
} from "./cases-layout";
import { useElementWidth } from "@/hooks/use-element-width";
import { CollapsibleLabel } from "./collapsible-label";
import { CasesListResults } from "./cases-list-results";
import { CasesResultsSkeleton } from "./cases-list-skeleton";
import { CasesTableColumnsMenu } from "./cases-table-columns-menu";
import { CasesViewTabs } from "./cases-view-tabs";
import { useCasesNavigation } from "./use-cases-navigation";
import { CasePeekProvider, useCasePeek } from "./use-case-peek";
import { CasesSelectionProvider } from "./use-cases-selection";
import { useTranslations } from "next-intl";

/**
 * The Cases landing.
 *
 * Three rows: the page title with its one strong action (Join a case — the whole
 * journey is a dialog, so it needs a button, not a page); the Bookmarked lens beside
 * it as an on/off switch; and the panel, whose header carries what narrows the list —
 * Share access for the selection, Columns, Filters, search — over the count of what
 * matched out of the whole book. Above the panel, two tabs: Active and Disposed. A
 * disposed case is all but archived and cases often share party names, so the page
 * opens on the live ones and keeps the disposed a tab away (tracker row 300, owner
 * Nov 30). Inside Active, Ongoing and Long pending register stay one group in the
 * Filters sheet. The Folders / List presentation toggle is gone too — its
 * folders were case stages, which the Filters sheet already carries as one group, so
 * the view was a second door to the same room. The list is the one view now.
 * Bookmarked stays outside the sheet because it is not a filter on the case; it is a
 * mark the person put there, and they want it in one flip.
 */
export function CasesScreen({
  query,
  cases,
  initialBookmarks,
  now,
}: {
  query: CasesQuery;
  cases: CaseRecord[];
  initialBookmarks: string[];
  now: number;
}) {
  const t = useTranslations();
  const router = useRouter();
  const { search, effective, go, onSearchChange } = useCasesNavigation(query);
  const [bookmarks, setBookmarks] = React.useState<ReadonlySet<string>>(
    () => new Set(initialBookmarks),
  );
  const { locale } = useLocale();
  const { profileRole, switchProfile } = useProfile();

  // Bulk share: select cases in the list, then Share access adds staff to all at once.
  const [selectedCases, setSelectedCases] = React.useState<Set<string>>(() => new Set());
  const [shareOpen, setShareOpen] = React.useState(false);
  /* Back from the litigant side reopens the pop-up where it left off (row 164). */
  const { resume: joinResume, endResume: endJoinResume } = useJoinResume("manual");
  const [joinOpen, setJoinOpen] = React.useState(Boolean(joinResume));
  const toggleSelected = React.useCallback((id: string) => {
    setSelectedCases((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);
  const setManySelected = React.useCallback((ids: readonly string[], on: boolean) => {
    setSelectedCases((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }, []);
  const shareCases: AccessCase[] = React.useMemo(
    () =>
      cases
        .filter((record) => selectedCases.has(record.id))
        .map((record) => ({
          id: record.id,
          title: partiesLabel(record),
          caseNumber: record.caseNumber,
          caseType: record.caseType,
          court: record.court,
          nextHearing: record.nextHearing?.on ?? "—",
        })),
    [cases, selectedCases],
  );

  /* Table or cards, for the parts CSS cannot reach (the peek's push, the toolbar's
     squeeze). The list's own width is the same container CSS queries, so both agree. */
  const [listRef, listSize] = useElementWidth<HTMLDivElement>();
  const fineTable = useMediaQuery(CASES_FINE_TABLE_QUERY);
  const landscape = useMediaQuery(CASES_LANDSCAPE_QUERY);
  const roomForTable = listSize !== null && listSize.width >= CASES_TABLE_ROOM_REM * listSize.rem;
  const tableShown = fineTable || (landscape && roomForTable);

  const totals = summariseCases(cases, bookmarks);
  const { caseTypes } = useCourt().profile;
  const viewCounts = countCasesByView({
    query: effective,
    bookmarks,
    now,
    source: cases,
    caseTypes,
  });
  /* "Showing 10 of 80": out of everything in this tab, not the whole book. */
  const viewTotal =
    effective.view === "disposed" ? totals.disposed : totals.ongoing + totals["long-pending"];
  const selection = selectCases({
    query: effective,
    bookmarks,
    now,
    source: cases,
    caseTypes,
  });
  const matched = selection.total;
  /* The long-pending flag repeats the filter when that is the only status shown. */
  const onlyLongPending = effective.status.length === 1 && effective.status[0] === "long-pending";

  function pageLink(page: number) {
    const href = buildCasesHref(effective, { page });
    return {
      href,
      onClick: (event: React.MouseEvent<HTMLAnchorElement>) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        router.push(href);
      },
    };
  }

  function toggleBookmark(id: string) {
    setBookmarks((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  /* Filters do not sort the list as each box is ticked — the real backend cannot
     re-sort on every keystroke, and a list that reshuffles under the sheet is its own
     kind of noise. The sheet holds a draft; Show cases commits it, and this brief hold
     stands in for the round trip the server will make, so the change reads as a
     deliberate step rather than a flicker. */
  const [filtersPending, setFiltersPending] = React.useState(false);
  const pendingTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  React.useEffect(() => () => clearTimeout(pendingTimer.current), []);
  const applyFilters = React.useCallback(
    (patch: Partial<CasesQuery>) => {
      setFiltersPending(true);
      go(patch);
      clearTimeout(pendingTimer.current);
      pendingTimer.current = setTimeout(() => setFiltersPending(false), 600);
    },
    [go],
  );

  /* Joining is the advocate journey. A litigant joins from their own home, so the
     same button sends them there rather than opening the advocate dialog. */
  function joinCase() {
    if (profileRole === "litigant") {
      router.push("/home?join=manual");
      return;
    }
    setJoinOpen(true);
  }

  /* The rail's Join a case lands here with `?join=1`: open the same journey the
     header button does, then drop the flag so the rail can open it again. */
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const joinRequested = searchParams.get("join") === "1";
  const [joinSeen, setJoinSeen] = React.useState(false);
  if (joinRequested !== joinSeen) {
    setJoinSeen(joinRequested);
    if (joinRequested && profileRole !== "litigant") setJoinOpen(true);
  }
  React.useEffect(() => {
    if (!joinRequested) return;
    if (profileRole === "litigant") {
      router.push("/home?join=manual");
      return;
    }
    const rest = new URLSearchParams(searchParams.toString());
    rest.delete("join");
    const qs = rest.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [joinRequested]);

  function clearAll() {
    onSearchChange("");
    go(clearedFilters());
  }

  /* A tab is a different list, so it gets the same short hold as applied filters.
     Search, Bookmarked, type and advocates carry over; Active's status pick and the
     stage or outcome filter belong to one view, so they are left behind. */
  function switchView(view: CasesView) {
    applyFilters({ view, status: [], stage: [], bucket: null });
  }

  let body: React.ReactNode;
  if (filtersPending) {
    body = <CasesResultsSkeleton />;
  } else if (cases.length === 0) {
    body = (
      <Empty className="border-0 p-0">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FolderOpenIcon aria-hidden />
          </EmptyMedia>
          <EmptyTitle className="text-title-s font-semibold">
            {t("casesCasesScreen_noCasesYet")}
          </EmptyTitle>
          <EmptyDescription className="text-body">
            {t("casesCasesScreen_aCaseAppearsHereOnceIts")}
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  } else if (viewTotal === 0) {
    /* Nothing in this tab at all, before any search or filter: say which list is
       empty and where the cases are, rather than "nothing matches". */
    const disposedView = effective.view === "disposed";
    body = (
      <Empty className="border-0 p-0">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FolderOpenIcon aria-hidden />
          </EmptyMedia>
          <EmptyTitle className="text-title-s font-semibold">
            {disposedView ? t("casesViewTabs_noDisposedCases") : t("casesViewTabs_noActiveCases")}
          </EmptyTitle>
          <EmptyDescription className="text-body">
            {disposedView
              ? t("casesViewTabs_aCaseMovesHereOnceDisposed")
              : t("casesViewTabs_everyCaseOnYourListIsDisposed")}
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  } else if (matched === 0) {
    /* The design system's neutral outcome (owner, Dec 24): a mark, what found nothing,
       and one way on. Matches waiting in the other tab come before clearing anything. */
    const otherView = effective.view === "disposed" ? "active" : "disposed";
    const elsewhere = effective.search ? viewCounts[otherView] : 0;
    const searchOnly = Boolean(effective.search) && !isNarrowed({ ...effective, search: "" });
    body = (
      <PageOutcome
        tone="neutral"
        icon={SearchXIcon}
        still
        as="p"
        className="[&_p:first-of-type]:text-title-s [&_p:first-of-type]:wrap-anywhere"
        title={
          effective.search
            ? t("casesCasesScreen_noCasesMatchSearch", { search: effective.search })
            : t("casesCasesScreen_noCasesMatchFilters")
        }
        body={
          elsewhere > 0
            ? t(
                otherView === "disposed"
                  ? "casesCasesScreen_matchesInDisposed"
                  : "casesCasesScreen_matchesInActive",
                { count: elsewhere },
              )
            : searchOnly
              ? t("casesCasesScreen_checkTheSpelling")
              : t("casesCasesScreen_changeFilters")
        }
        action={
          elsewhere > 0 ? (
            <Button variant="outline" onClick={() => switchView(otherView)}>
              {otherView === "disposed"
                ? t("casesCasesScreen_seeDisposed")
                : t("casesCasesScreen_seeActive")}
            </Button>
          ) : (
            <Button variant="outline" onClick={clearAll}>
              {searchOnly
                ? t("casesCasesScreen_clearSearch")
                : t("casesCasesScreen_clearAllFilters")}
            </Button>
          )
        }
      />
    );
  } else {
    body = (
      <CasesListResults
        selection={selection}
        pageSize={effective.pageSize}
        onPageSizeChange={(pageSize) => go({ pageSize })}
        bookmarks={bookmarks}
        onToggleBookmark={toggleBookmark}
        pageLink={pageLink}
        framed={false}
        hideLongPendingFlag={onlyLongPending}
        tableOnly={CASES_TABLE_ONLY}
        cardsOnly={CASES_CARDS_ONLY}
      />
    );
  }

  const panel =
    query.demo === "error" ? (
      <Banner
        variant="error"
        action={
          <Button variant="outline" onClick={() => go({ demo: null })}>
            {t("casesCasesScreen_tryAgain")}
          </Button>
        }
      >
        {t("casesCasesScreen_casesCouldNotBeLoadedNothing")}
      </Banner>
    ) : (
      <div
        className={cn(
          "flex flex-col gap-6",
          // The white frame is the table's. Below `md` every case is its own
          // card, and a framed card full of bordered cards was a box of boxes
          // with 24px lost on each side of a 375px screen (owner, Sept 21).
          CASES_TABLE_FRAME,
        )}
      >
        {/* What narrows the list sits with the list: the selection's action,
              the filters, the search. When the peek pushes the column, this row
              compresses in place rather than wrapping below the title. */}
        <CasesToolbar
          tableShown={tableShown}
          matched={matched}
          total={viewTotal}
          selectedCount={selectedCases.size}
          onShare={() => setShareOpen(true)}
          query={effective}
          cases={cases}
          totals={totals}
          onApply={applyFilters}
          search={search}
          onSearchChange={onSearchChange}
        />

        {/* `empty:hidden`: with nothing applied this held a gap of its own. */}
        <div className={cn(SIDE_PANEL_PUSH, "empty:hidden")}>
          <CasesAppliedFilters query={effective} onChange={applyFilters} />
        </div>

        {body}
      </div>
    );

  return (
    <CasesSelectionProvider
      value={{
        selected: selectedCases,
        toggle: toggleSelected,
        setMany: setManySelected,
        enabled: true,
      }}
    >
      <CasePeekProvider now={now}>
        {/* The Pending tasks ground, as on the case page, so the white panel and
          its edge stand off the page (owner, Sept 18). */}
        <CasePeekPushRegion
          pushNow={tableShown}
          className="flex min-w-0 flex-1 flex-col gap-4 bg-muted p-6 md:p-8 dark:bg-background"
        >
          {/* One plane above the panel: the title, then on the right the Bookmarked
            lens and the page's one bg-primary action (Laws: ration teal). Bookmarked is
            an icon toggle — a view the person turns on and off, not a command — its
            meaning carried by a tooltip so it stays a single quiet mark beside the loud
            teal action. It sits here rather than in the panel because it is about the
            person, not the case, and beside Join a case because that is the other thing
            on this page that is theirs to do. */}
          <header
            className={"flex flex-wrap items-center justify-between gap-4 " + SIDE_PANEL_PUSH}
          >
            <h1 className={PAGE_TITLE}>{t("casesCasesScreen_cases")}</h1>
            <div className="flex min-w-0 flex-wrap items-center gap-3">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Toggle
                    variant="outline"
                    pressed={effective.bookmarked}
                    onPressedChange={(bookmarked) => go({ bookmarked })}
                    aria-label={t("casesCasesScreen_bookmarkedCases")}
                    className="size-10 shrink-0"
                  >
                    <BookmarkIcon
                      aria-hidden
                      className={effective.bookmarked ? "fill-current" : undefined}
                    />
                  </Toggle>
                </TooltipTrigger>
                <TooltipContent>{t("casesCasesScreen_bookmarkedCases")}</TooltipContent>
              </Tooltip>
              <Button size="lg" onClick={joinCase} className="shrink-0">
                <UserPlusIcon data-icon="inline-start" aria-hidden />
                {pick(advJoinPage.cta, locale)}
              </Button>
            </div>
          </header>

          {/* The tab strip's own rule also parts the page's header from the list
            on a phone, where the table's white frame is gone (the hairline that
            did this before, owner Sept 21). */}
          <CasesViewTabs
            view={effective.view}
            counts={viewCounts}
            onChange={switchView}
            stripClassName={SIDE_PANEL_PUSH}
            className={CASES_LIST_CONTAINER}
            ref={listRef}
          >
            {panel}
          </CasesViewTabs>
        </CasePeekPushRegion>
      </CasePeekProvider>
      <ShareDialog
        open={shareOpen}
        onOpenChange={setShareOpen}
        cases={shareCases}
        locale={locale}
      />
      {/* The join journey — lookup → code → details → role → vakalatnama → pay → done —
          runs here, over the list it will add to. Discovering mid-journey that you
          are a party rather than a representative hands off to the same profile
          switch the rail's foot offers. */}
      <AdvocateJoinCaseDialog
        key={joinResume ? "resume" : "fresh"}
        open={joinOpen}
        onOpenChange={(open) => {
          setJoinOpen(open);
          if (!open) endJoinResume();
        }}
        mode="manual"
        resume={joinResume}
        locale={locale}
        onJoined={() => {
          /* The dialog's done-stage reports the outcome (joined, or waiting on an
             approver). A joined case surfaces in this list once the backend lands. */
        }}
        onJoinAsLitigant={(kind, code) => {
          startJoinHandoff({ kind, mode: "manual", code, from: currentPage() });
          setJoinOpen(false);
          if (profileRole === "advocate") switchProfile();
          // Carry on with the case already found and verified (JOIN-20).
          router.push(`/home?join=handoff&as=${kind}`);
        }}
      />
    </CasesSelectionProvider>
  );
}

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

/**
 * Whether the toolbar's labelled buttons would push past "Your cases" onto a second
 * line. Measures the group while its labels show and keeps that width, since a folded
 * group cannot say how wide it would be; the count beside it is re-read on every
 * resize. Measured before paint, so the wrong form does not flash. Phones never ask:
 * their group has no box (`contents`) and the toolbar is a column anyway.
 */
function useLabelsTight(forced: boolean) {
  const barRef = React.useRef<HTMLDivElement>(null);
  const headingRef = React.useRef<HTMLDivElement>(null);
  const groupRef = React.useRef<HTMLDivElement>(null);
  /* The labelled group's natural width, read only while it had room to spare: with
     no spare room it may already be squeezed (its search shrinks first), so that
     reading would understate it. */
  const labelledWidth = React.useRef<number | null>(null);
  /* The bar's width when the labels last gave way, so a folded group with no reading
     yet tries its labels again only once the bar has grown. */
  const foldedAt = React.useRef(0);
  const [on, setOn] = React.useState(false);

  useIsomorphicLayoutEffect(() => {
    const bar = barRef.current;
    const heading = headingRef.current;
    const group = groupRef.current;
    if (!bar || !heading || !group) return;
    const measure = () => {
      const groupWidth = group.getBoundingClientRect().width;
      if (groupWidth === 0) return;
      const gap = Number.parseFloat(getComputedStyle(bar).columnGap) || 0;
      const room = bar.clientWidth;
      const headingWidth = heading.getBoundingClientRect().width;
      if (forced) return;
      if (!on) {
        const spare = room - (headingWidth + gap + groupWidth);
        if (spare > 1) {
          labelledWidth.current = groupWidth;
          return;
        }
        foldedAt.current = room;
        setOn(true);
        return;
      }
      if (labelledWidth.current !== null) {
        setOn(room < headingWidth + gap + labelledWidth.current);
      } else if (room > foldedAt.current) {
        setOn(false);
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    observer.observe(heading);
    observer.observe(group);
    return () => observer.disconnect();
  }, [forced, on]);

  return { on, barRef, headingRef, groupRef };
}

/** `sm` up to `lg`: a tablet held upright, or a small window. */
const UPRIGHT_TABLET_QUERY = "(min-width: 640px) and (max-width: 1023.98px)";

/**
 * The panel's top row: what the list is (title + count) on the left, what narrows it on
 * the right. When the peek is docked open it squeezes this column, so the row reads the
 * peek state and compresses in place rather than wrapping under the title — Share access
 * and Columns fall to icon buttons, Filters to its icon with the count as a corner badge,
 * and the search narrows. A tooltip carries each icon's name so nothing is lost.
 */
function CasesToolbar({
  tableShown,
  matched,
  total,
  selectedCount,
  onShare,
  query,
  cases,
  totals,
  onApply,
  search,
  onSearchChange,
}: {
  /** Whether the list is the table: the peek docks beside it and squeezes this row. */
  tableShown: boolean;
  matched: number;
  total: number;
  selectedCount: number;
  onShare: () => void;
  query: CasesQuery;
  cases: CaseRecord[];
  totals: Record<CaseStatus | "bookmarked", number>;
  onApply: (patch: Partial<CasesQuery>) => void;
  search: string;
  onSearchChange: (value: string) => void;
}) {
  const t = useTranslations();
  const { record, closing } = useCasePeek();
  // Compress the moment a close begins (not when it ends), so the buttons morph back to
  // labels in step with the panel sliding out and the chrome easing back — no end-pop.
  // Only where the peek docks beside the table. On a phone it is a drawer and on an
  // upright tablet it lies over the cards, and the toolbar re-arranging itself
  // behind either was movement with no cause (owner, Sept 21).
  const pushes = tableShown;
  const squeezed = pushes && Boolean(record) && !closing;
  // A tablet held upright (iPad Air, 820) has room for one line only if the two
  // actions give up their words (owner, Sept 21). Same icon form the docked
  // peek already uses, so it is one compact state, reached two ways.
  const upright = useMediaQuery(UPRIGHT_TABLET_QUERY);
  // And wherever the labelled buttons would not fit beside "Your cases" (the side
  // menu open on a 1024 screen, say), the same icon form rather than a second line
  // (owner, Nov 30). The labelled group's width is measured while it shows, then kept,
  // so the choice does not flip back and forth as the labels fold.
  const { on: tight, barRef, headingRef, groupRef } = useLabelsTight(squeezed || upright);
  const compact = squeezed || upright || tight;

  return (
    <div
      ref={barRef}
      className={
        // What the list is, then its actions and search as one group. Phone: a
        // column, search before actions. `sm` up: one line, heading left, the
        // group right.
        "flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center " +
        (compact ? "sm:flex-nowrap " : "sm:flex-wrap ") +
        SIDE_PANEL_PUSH
      }
    >
      <div ref={headingRef} className="flex min-w-0 flex-col gap-1 max-sm:order-1 sm:shrink-0">
        <h2 className="text-title-s font-semibold">{t("casesCasesScreen_yourCases")}</h2>
        {/* Says how many matched out of everything, so a filtered list is never
            mistaken for the whole book. */}
        <p className="text-body-compact text-muted-foreground tabular-nums" aria-live="polite">
          Showing {matched} of {total} {total === 1 ? "case" : "cases"}
        </p>
      </div>
      {/* Share, Columns, Filters and the search are one group, 8px apart, so the
          search sits as close to Filters as the buttons sit to each other, and the
          count keeps the bar's 16px before it (owner, Nov 30). On a phone the group
          dissolves (`contents`) so the search keeps its own line above the buttons. */}
      <div
        ref={groupRef}
        className={
          "contents sm:ml-auto sm:flex sm:min-w-0 sm:items-center sm:justify-end sm:gap-2 " +
          (compact ? "sm:flex-nowrap" : "sm:flex-wrap")
        }
      >
        <div
          className={
            "flex min-w-0 items-center gap-2 max-sm:order-3 sm:justify-end " +
            // On one line the buttons keep their width and the search gives way;
            // shrunk, this right-aligned row pushed its buttons over the count.
            (compact ? "flex-nowrap sm:shrink-0" : "flex-wrap") +
            // Below `sm`: search on its own line first, then Share access and
            // Filters splitting the next one. Wrapped left, they read as dropped.
            " max-sm:[&>[data-toolbar-action]]:flex-1"
          }
        >
          <Tooltip>
            <TooltipTrigger asChild>
              {/* Icon only, the button keeps the 40px touch floor (DS ACCESSIBILITY
                  §8); px-2.5 alone made it 38 wide. A count badge widens it. */}
              <Button
                variant="outline"
                disabled={selectedCount === 0}
                onClick={onShare}
                data-toolbar-action
                className={
                  "relative shrink-0 gap-0 duration-300 " + (compact ? "min-w-10 px-2.5" : "px-4")
                }
                aria-label={`Share access${selectedCount ? `, ${selectedCount} selected` : ""}`}
              >
                <Share2Icon aria-hidden />
                <CollapsibleLabel show={!compact}>
                  {t("casesCasesScreen_shareAccess")}
                </CollapsibleLabel>
                {selectedCount ? (
                  <span className="ms-1.5 inline-flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-caption font-medium tabular-nums text-primary-foreground">
                    {selectedCount}
                  </span>
                ) : null}
              </Button>
            </TooltipTrigger>
            {/* The name only needs a tooltip while the label is collapsed. */}
            {compact ? <TooltipContent>{t("casesCasesScreen_shareAccess")}</TooltipContent> : null}
          </Tooltip>
          {/* Columns belong to the table. The cards below `md` have one designed
            shape, so the control that would do nothing there is not offered. */}
          <div className={CASES_TABLE_ONLY}>
            <CasesTableColumnsMenu compact={compact} />
          </div>
          <CasesFiltersButton
            query={query}
            cases={cases}
            totals={totals}
            onApply={onApply}
            compact={compact}
          />
        </div>
        {/* Compact: the toolbar lives inside the card's p-6, so its right edge sits a
          padding-width in from Join a case (which is in the outer header). Pull the
          search out by that 6 so its right edge lands on the same vertical plane as
          Join (owner, Sept 11), and ease the width so it grows back with everything
          else. Only the search moves; the icons stay packed to its left. */}
        <div
          className={
            "min-w-0 transition-[width,margin] duration-300 ease-out max-sm:order-2 " +
            (squeezed
              ? "-mr-6 w-44"
              : upright
                ? // 160px, and down to 96px when a long count needs the room: with
                  // the menu open on an upright iPad mini, "Showing 1,180 of 1,180
                  // cases" still fits beside the buttons (owner, Nov 30).
                  "w-40 min-w-24 shrink"
                : "w-full sm:w-72 lg:w-52 xl:w-72")
          }
        >
          <Label htmlFor="cases-search" className="sr-only">
            {t("casesCasesScreen_searchCases")}
          </Label>
          <InputGroup>
            <InputGroupAddon>
              <SearchIcon aria-hidden />
            </InputGroupAddon>
            <InputGroupInput
              id="cases-search"
              type="search"
              autoComplete="off"
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              // Short enough to read whole in the narrower box the toolbar gets on a
              // tablet on its side; the magnifier already says "search".
              placeholder={
                compact ? t("casesCasesScreen_search") : t("casesCasesScreen_caseNameOrNumber")
              }
            />
          </InputGroup>
        </div>
      </div>
    </div>
  );
}
