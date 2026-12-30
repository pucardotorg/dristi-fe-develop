"use client";

import "./quick.css";
import "./week.css";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  ArrowRightIcon,
  PlusIcon,
  ChevronDownIcon,
  BookmarkIcon,
  FilePlusIcon,
  PlugZapIcon,
  TriangleAlertIcon,
  FileTextIcon,
  ScrollTextIcon,
  UserPlusIcon,
  type LucideIcon,
} from "lucide-react";

import { HearingsTodayCard } from "@/components/advocate/home-v2/hearings-today-card";
import { TodosCard } from "@/components/advocate/home-v2/todos-card";
import { RecentCasesCard } from "@/components/advocate/home-v2/recent-card";
import { CardBoard, type SlotId } from "@/components/advocate/home-v2/card-board";
import { useOpenHomeTask } from "@/components/advocate/home-v2/use-open-home-task";
import { useMinWidth } from "@/hooks/use-min-width";
import { useLocalStorageValue, writeLocalStorageValue } from "@/hooks/use-local-storage-value";
import { PANEL_CLASS } from "@/components/shell/panel";
import { useJoinCase } from "@/components/join/join-case-provider";
import { useProfile } from "@/components/shell/profile";
import { createVak } from "@/lib/vakalatnama/store";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { comingUp, HOME_CALENDAR, longDay, shortDay } from "@/lib/advocate/home-dashboard";
import type { HomeDay } from "@/lib/advocate/types";
import { homeMomentDue, homeVisitDay, markHomeMoment } from "@/lib/advocate/home-visit";
import {
  useHomeDashboard,
  type HomeDashboard,
  type HomeDashboardLoad,
} from "@/lib/advocate/use-home-dashboard";
import type { MessageKey } from "@/i18n/messages";
import { cn } from "@/lib/utils";

/**
 * The advocate Home (owner, 2026-11-13 to 11-16; agreed frame: board round 5, with round 8's
 * ②). On the first visit of the day it says how the day looks, and gives one easy way in:
 * act on a thing here, or open the page that owns it. It is not any of those pages.
 *
 * Five fixed questions, one order, every card a fixed size: the size never changes with the
 * data, so an empty card keeps its place and just says nothing is there. Lists are capped;
 * what does not fit is a count and a link, never an inner scroll.
 *
 * Bookmarked cases carry one mark everywhere (the Cases page's bookmark, filled). ① and ②
 * keep their own order and are only marked; ③ and ④ put bookmarked cases first; ⑤ counts
 * them above the day.
 *
 * Reads the day through `useHomeDashboard()`; a to-do's button opens the same window as Take
 * action (`use-open-home-task.ts`), and finishing it there takes it off ②'s list and ⑤
 * together. A refresh restores the demo day.
 */

const START: { label: MessageKey; hint: MessageKey; href: string; icon: LucideIcon }[] = [
  {
    label: "dashboardHome_fileACase",
    hint: "dashboardHome_fileACaseHint",
    /* Straight into a new filing, not the filings list (owner, 2026-11-19). */
    href: "/filings/new",
    icon: FilePlusIcon,
  },
  {
    label: "dashboardHome_raiseApplication",
    hint: "dashboardHome_raiseApplicationHint",
    href: "/raise-application",
    icon: FileTextIcon,
  },
  {
    label: "dashboardHome_joinACase",
    hint: "dashboardHome_joinACaseHint",
    href: "/cases?join=1",
    icon: UserPlusIcon,
  },
  {
    label: "dashboardHome_vakalatnama",
    hint: "dashboardHome_vakalatnamaHint",
    href: "/vakalatnama",
    icon: ScrollTextIcon,
  },
];

/* "Good morning, Anjali": the full greeting (owner, 2026-12-16; it was "Morning, Anjali" so a
   phone fit it beside its Quick actions button). A long name wraps under itself. */
const DEFAULT_ORDER: SlotId[] = ["hearings", "todos", "week", "recent"];
/** The desktop right column's cards: the only ones that move there. */
const SIDE: ReadonlySet<SlotId> = new Set(["week", "recent"]);
const noopSubscribe = () => () => {};
const ORDER_KEY = "dristi.advocate-home.card-order.v1";

/** The saved order if it is a whole, valid one; else the default. */
function parseOrder(raw: string | null): SlotId[] {
  try {
    const saved: unknown = JSON.parse(raw ?? "null");
    if (
      Array.isArray(saved) &&
      saved.length === DEFAULT_ORDER.length &&
      DEFAULT_ORDER.every((id) => saved.includes(id))
    )
      return saved as SlotId[];
  } catch {
    /* unreadable: the default */
  }
  return DEFAULT_ORDER;
}

/** Puts `part`'s new order back into the places its cards hold in `all`. */
function mergeInto(all: SlotId[], part: SlotId[]): SlotId[] {
  const inPart = new Set(part);
  let i = 0;
  return all.map((id) => (inPart.has(id) ? part[i++] : id));
}

function greetingFor(hour: number): MessageKey {
  if (hour < 12) return "dashboardHome_greetingMorning";
  if (hour < 17) return "dashboardHome_greetingAfternoon";
  return "dashboardHome_greetingEvening";
}

export function DashboardHomeV2({ firstName }: { firstName: string }) {
  const { load, reload } = useHomeDashboard();
  if (load.state === "ready") return <HomeBoard firstName={firstName} data={load.data} />;
  return (
    <main className="@container flex min-w-0 flex-1 flex-col bg-muted md:bg-surface-sunken dark:bg-background">
      {/* The board's own width while it loads, so nothing jumps when it arrives. */}
      <div className="mx-auto flex w-full max-w-[100rem] flex-col gap-6 px-4 pt-6 pb-12 lg:px-6 lg:pt-8">
        <HomeLoadState load={load} onRetry={reload} />
      </div>
    </main>
  );
}

/** Loading, "not connected yet" and load failed, as the process screen shows them. */
function HomeLoadState({ load, onRetry }: { load: HomeDashboardLoad; onRetry: () => void }) {
  const t = useTranslations();
  if (load.state === "loading") {
    return (
      <section
        aria-busy="true"
        aria-label={t("dashboardHome_loading")}
        className="flex min-w-0 flex-col gap-6 rounded-xl border border-hairline bg-card p-6 shadow-raised"
      >
        <Skeleton className="h-10 w-full max-w-md" />
        <Skeleton className="h-10 w-full" />
        {[0, 1, 2, 3, 4].map((row) => (
          <Skeleton key={row} className="h-12 w-full" />
        ))}
      </section>
    );
  }
  const notConnected = load.state === "not-connected";
  return (
    <section className="flex min-w-0 flex-col rounded-xl border border-hairline bg-card p-6 shadow-raised">
      <Empty className="border-0 p-0">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            {notConnected ? <PlugZapIcon aria-hidden /> : <TriangleAlertIcon aria-hidden />}
          </EmptyMedia>
          <EmptyTitle className="text-title-s font-semibold">
            {notConnected
              ? t("dashboardHome_notConnectedTitle")
              : t("dashboardHome_loadFailedTitle")}
          </EmptyTitle>
          <EmptyDescription className="text-body">
            {notConnected
              ? t("dashboardHome_notConnectedDescription")
              : t("dashboardHome_loadFailedDescription")}
          </EmptyDescription>
        </EmptyHeader>
        {/* "Not connected yet" is a fact, not a failure: nothing to retry. */}
        {notConnected ? null : (
          <EmptyContent>
            <Button variant="outline" onClick={onRetry}>
              {t("dashboardHome_tryAgain")}
            </Button>
          </EmptyContent>
        )}
      </Empty>
    </section>
  );
}

function HomeBoard({ firstName, data }: { firstName: string; data: HomeDashboard }) {
  const tr = useTranslations();
  const base = data.day;

  /* The cards' entrance (hearing rings, the week's bars) plays on the first Home of the day in
     this tab: after a refresh, a sign-in or a new day. Coming back from another page, everything
     is already in place (owner, 2026-12-16: replaying it on every return was jarring). Decided
     once, when the board mounts. */
  const [visitDay] = React.useState(() => homeVisitDay());
  const [entrance] = React.useState(() => homeMomentDue("entrance", visitDay));
  React.useEffect(() => markHomeMoment("entrance", visitDay), [visitDay]);

  /* Once the header (and its Quick actions) has scrolled under the top bar, the floating ones
     show; back in view, they leave. */
  const headerRef = React.useRef<HTMLElement>(null);
  const [away, setAway] = React.useState(false);
  const [barH, setBarH] = React.useState(0);
  React.useEffect(() => {
    const check = () => {
      const bar = document.querySelector<HTMLElement>("header")?.offsetHeight ?? 0;
      const h = headerRef.current;
      setBarH(bar);
      if (h) setAway(h.getBoundingClientRect().bottom < bar);
    };
    const first = requestAnimationFrame(check);
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      cancelAnimationFrame(first);
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, []);
  const { open: openTask, isDone, layer: taskLayer } = useOpenHomeTask();

  /* Finished in its window on this visit: it counts as done now. */
  const day: HomeDay = {
    ...base,
    tasks: base.tasks.map((t) =>
      isDone(t)
        ? {
            ...t,
            completions: [
              ...(t.completions ?? []),
              { at: new Date(base.now).toISOString(), type: "completed" as const },
            ],
          }
        : t,
    ),
  };
  const nowDate = React.useMemo(() => new Date(base.now), [base.now]);

  /* The cards' order, set by dragging. Kept on this device across visits (owner, 2026-11-20:
     the one exception to "a refresh restores the demo", since redoing your layout on every visit
     would annoy people). Read on the client's first render; the server's pass doesn't use it. */
  const order = parseOrder(useLocalStorageValue(ORDER_KEY));
  const setOrder = (next: SlotId[]) => writeLocalStorageValue(ORDER_KEY, JSON.stringify(next));
  const wide = useMinWidth(1280);
  const ready = React.useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const renderCard = (id: SlotId): React.ReactNode => {
    switch (id) {
      case "hearings":
        return (
          <HearingsTodayCard
            courts={data.hearings.courts}
            nextCourts={data.hearings.nextCourts}
            entrance={entrance}
          />
        );
      case "todos":
        return (
          <TodosCard tasks={day.tasks} today={day.today} onAct={(task) => void openTask(task)} />
        );
      case "week":
        return <ComingUpCard day={day} entrance={entrance} />;
      case "recent":
        return <RecentCasesCard today={day.today} cases={data.cases} joined={data.joined} />;
    }
  };
  const hour = Number(
    new Intl.DateTimeFormat("en-IN", {
      hour: "numeric",
      hour12: false,
      timeZone: "Asia/Kolkata",
    }).format(base.now),
  );

  return (
    <main className="@container flex min-w-0 flex-1 flex-col bg-muted md:bg-surface-sunken dark:bg-background">
      {/* From a tablet up, the Hearings page's darker beige (surface-sunken; owner, Dec 17). */}
      {/* Capped at 100rem (1600px), up from 80rem (lead designer and owner, Dec 17): at 80rem a
          wider laptop showed a band of empty page either side, wider still with the side menu
          collapsed. Hearings and Cases run full width; Home keeps a ceiling so its two columns
          don't stretch thin on a large monitor. */}
      <div className="mx-auto flex w-full max-w-[100rem] flex-col gap-6 px-4 pt-6 pb-12 lg:px-6 lg:pt-8">
        {/* The date box from the Hearings home (still, it doesn't change day here), the greeting
            beside it, and Quick actions (owner, 2026-11-19: the launcher's row of big cards pushed
            every card down). On the cards' own grid, so Quick actions is the right column's width,
            right above it, with the same 24px gap as between the cards. */}
        <header
          ref={headerRef}
          className="flex min-w-0 flex-col gap-4 xl:grid xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] xl:items-center xl:gap-6"
        >
          {/* On a desktop the date and greeting start at the cards' content edge, not their border
              (owner, 2026-12-16). */}
          <div className="flex min-w-0 items-center gap-6 xl:pl-6">
            <TodayBox now={nowDate} />
            <span aria-hidden="true" className="hidden h-18 w-px shrink-0 bg-hairline lg:block" />
            {/* On an iPad the Quick actions button sits at the greeting's right, centred on the
                greeting and date together (owner, 2026-11-19: level with the first line it sat too
                high). On a phone it goes under them, full width (owner, 2026-12-16: the full
                greeting wraps to two lines beside it on many phones). */}
            <div className="flex min-w-0 flex-1 items-center justify-between gap-3 max-sm:flex-col max-sm:items-stretch max-sm:gap-4">
              <div className="flex min-w-0 flex-col gap-1">
                <h1 className="text-title font-semibold tracking-tight text-balance break-words">
                  {tr(greetingFor(hour), { name: firstName })}
                </h1>
                <p className="text-body-compact text-muted-foreground lg:sr-only">
                  {longDay(base.today)}
                </p>
              </div>
              <QuickActions phone />
            </div>
          </div>
          <QuickActions />
        </header>

        {!ready ? (
          <>
            {/* Before the page knows its width (the server's pass): the default order, nothing
                movable yet, drawn by CSS alone so no width flashes the wrong layout.
                Left: Your hearings, then Your to-dos (owner, 2026-11-19: it was cramped beside
                hearings). Right: Your week ahead, then Recent cases. Must do today and
                Waiting on you merged into Your to-dos; Insights is out of draft 2 for this release
                (tag home-v2-before-todos keeps it; draft 1 runs it). */}
            <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
              <div className="flex min-w-0 flex-col gap-6">
                {renderCard("hearings")}
                {renderCard("todos")}
              </div>
              {/* Below 1280px Your week ahead and Recent cases stack full width under the left
                  cards (owner, 2026-12-16: with Updates gone, Your week ahead takes the iPad's
                  full width). Desktop: one column that sticks once its end is in view, while the
                  left column scrolls on (owner, 2026-11-19). */}
              <StickyColumn className="flex min-w-0 flex-col gap-6">
                {renderCard("week")}
                {renderCard("recent")}
              </StickyColumn>
            </div>
          </>
        ) : wide ? (
          /* Desktop: the two columns stay; only the right column's cards move (lead designer,
             2026-11-20). Hearings and to-dos keep the left. */
          <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
            <div className="flex min-w-0 flex-col gap-6">
              {order
                .filter((id) => !SIDE.has(id))
                .map((id) => (
                  <React.Fragment key={id}>{renderCard(id)}</React.Fragment>
                ))}
            </div>
            <StickyColumn className="min-w-0">
              <CardBoard
                label={tr("dashboardHome_cardsBesideYourDay")}
                ids={order.filter((id) => SIDE.has(id))}
                onReorder={(side) => setOrder(mergeInto(order, side as SlotId[]))}
                render={renderCard}
              />
            </StickyColumn>
          </div>
        ) : (
          /* Phones and iPads: one stack, so every card moves. */
          <CardBoard
            label={tr("dashboardHome_homeCards")}
            ids={order}
            onReorder={(ids) => setOrder(ids as SlotId[])}
            render={renderCard}
          />
        )}
      </div>
      <FloatingQuickActions show={away} top={barH + 12} />
      {taskLayer}
    </main>
  );
}

/* ── Shared pieces ────────────────────────────────────────────────────── */

/**
 * The four ways to start something (owner, 2026-11-19), two by two, as tall as the date component
 * beside the greeting (120px). No title: the space goes to the actions. Each says it can be
 * pressed: a straight arrow after its name, and a brand-tinted hover.
 * Four separate raised tiles, each a button of its own (owner's pick, 2026-11-19).
 */
/** Vakalatnama starts a new one, as the Vakalatnama page's own "New vakalatnama" does: create a
    blank instrument for whoever is signed in, then open it (owner, 2026-11-19). The link still
    points at the list, so opening it in a new tab lands somewhere sensible. */
function useNewVak() {
  const router = useRouter();
  const { profileRole } = useProfile();
  return (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    router.push(`/vakalatnama/${createVak(profileRole === "litigant" ? "litigant" : "advocate")}`);
  };
}

/** Join a case opens over Home rather than going to Cases first (design critique, Dec 24).
    The link still points there, for a new tab. */
function useJoinHere() {
  const { openJoinCase } = useJoinCase();
  return (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    openJoinCase();
  };
}

/** What a quick action does here instead of following its link, by address. */
function useStartActions(): Record<string, (e: React.MouseEvent) => void> {
  return { "/vakalatnama": useNewVak(), "/cases?join=1": useJoinHere() };
}

/** The four actions as tiles: the desktop header's 2x2, and the rows of the phone drawer. */
function ActionTiles({ onAct }: { onAct?: () => void }) {
  const t = useTranslations();
  const act = useStartActions();
  return START.map(({ label, href, icon: Icon }) => (
    <li key={label} className="flex min-w-0">
      <Link
        href={href}
        onClick={(e) => {
          act[href]?.(e);
          onAct?.();
        }}
        className={cn(
          "group/qa flex h-14 min-w-0 flex-1 items-center gap-1.5 rounded-xl border bg-card px-2 text-body-compact font-semibold outline-none transition-colors hover:border-brand-muted-hover hover:bg-brand-muted/40 focus-visible:ring-3 focus-visible:ring-focus-ring motion-reduce:transition-none",
          PANEL_CLASS,
        )}
      >
        <span
          aria-hidden="true"
          className="flex size-7 shrink-0 items-center justify-center rounded-md bg-brand-muted text-brand-muted-foreground transition-colors group-hover/qa:bg-card motion-reduce:transition-none"
        >
          <Icon className="size-3.5" />
        </span>
        <span className="line-clamp-2 min-w-0 flex-1 leading-tight">{t(label)}</span>
        {/* A straight arrow after the name (owner, 2026-11-19: not the corner ↗). */}
        <ArrowRightIcon
          aria-hidden="true"
          className="size-3.5 shrink-0 text-muted-foreground transition-[color,translate] group-hover/qa:translate-x-0.5 group-hover/qa:text-brand-muted-foreground motion-reduce:transition-none"
        />
      </Link>
    </li>
  ));
}

/** The bottom drawer the phone and iPad buttons open: the four actions as full-width rows. */
function QuickActionsDrawer({ children }: { children: React.ReactNode }) {
  const t = useTranslations();
  /* Closed by the action itself: one that opens a window here never leaves the page. */
  const [open, setOpen] = React.useState(false);
  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>{children}</DrawerTrigger>
      <DrawerContent
        style={{ paddingBottom: "calc(var(--spacing) * 4 + env(safe-area-inset-bottom))" }}
      >
        <DrawerHeader className="text-left">
          <DrawerTitle className="text-left">{t("dashboardHome_quickActions")}</DrawerTitle>
          <DrawerDescription className="sr-only">
            {t("dashboardHome_startSomethingNew")}
          </DrawerDescription>
        </DrawerHeader>
        <ul className="flex flex-col gap-2 px-4">
          <ActionTiles onAct={() => setOpen(false)} />
        </ul>
      </DrawerContent>
    </Drawer>
  );
}

function QuickActions({ phone }: { phone?: boolean }) {
  const t = useTranslations();
  /* Below 1280px (phones and iPads): one compact button beside the greeting; the four actions
     open in a bottom drawer, as the court timeline does (owner and lead
     designer, 2026-11-19: on a phone, in court, the day's hearings matter more than starting
     something new). */
  if (phone)
    return (
      <QuickActionsDrawer>
        {/* The page's one primary button: sized to its words on an iPad (owner, 2026-11-19: full
            width was too heavy there), full width under the greeting on a phone (owner,
            2026-12-16). The chevron points down, the usual "opens a menu" mark. */}
        <Button className="shrink-0 max-sm:w-full xl:hidden">
          {t("dashboardHome_quickActions")}
          <ChevronDownIcon data-icon="inline-end" aria-hidden="true" />
        </Button>
      </QuickActionsDrawer>
    );
  /* Desktop (1280+, iPad Pro sideways too): the four tiles, two by two, beside the greeting where
     they cost no height. Two 56px rows and an 8px gap: 120px, the date component's height. */
  return (
    <nav aria-label={t("dashboardHome_quickActions")} className="min-w-0 max-xl:hidden">
      <ul className="grid grid-cols-2 gap-2">
        <ActionTiles />
      </ul>
    </nav>
  );
}

/**
 * Quick actions that follow you once the header's have scrolled away (owner, 2026-11-19: on a
 * long scroll, especially a phone's, you can still act without going back up). Both lift on a
 * shadow over the cards and leave when the header comes back into view.
 * - Phones and iPads: a button rises in the bottom right reading "+ Quick actions", then after a
 *   moment shrinks to a round "+" so the eye can follow what it became. It opens the same drawer.
 * - Desktop: a floating pill near the top with the four actions as compact buttons.
 */
function FloatingQuickActions({ show, top }: { show: boolean; top: number }) {
  const tr = useTranslations();
  const act = useStartActions();
  /* Phones and tablets: wide with its words only the first time it shows that day in this tab,
     then round 1.5s later; after that it just pops in as the "+" (owner, 2026-11-19: the full
     label every time was irritating). "idle" until first shown, so nothing animates on load; "in" / "out" drive the
     motion (quick.css). */
  const [wide, setWide] = React.useState(() => homeMomentDue("quickIntro", homeVisitDay()));
  const [shown, setShown] = React.useState(show);
  const [state, setState] = React.useState<"idle" | "in" | "out">(show ? "in" : "idle");
  const [hover, setHover] = React.useState(false);
  const [tapped, setTapped] = React.useState(false);
  const [intro, setIntro] = React.useState(false);
  if (shown !== show) {
    setShown(show);
    setState(show ? "in" : "out");
    /* Leaving forgets it was open. The bar goes inert as it leaves, and an inert element never
       hears the pointer leave it, so a bar left open under a resting pointer came back still open
       and stayed open until it left again (owner, 2026-11-20). */
    setHover(false);
    setTapped(false);
    /* Leaving mid-introduction folds it too: the bar shuts as it slides away and the phone button
       drops its words, and both come back as the plain "+". Left open, the bar slid out only a
       circle's width before vanishing, and came back open for good (owner, 2026-12-16). */
    if (!show) {
      setIntro(false);
      setWide(false);
    }
  }
  React.useEffect(() => {
    if (!show) return;
    const id = window.setTimeout(() => setWide(false), 1500);
    return () => window.clearTimeout(id);
  }, [show]);

  /* Desktop: the "+" slides in from the right edge. The first time it shows that day in this tab
     it then opens leftward into the bar, holds a second, and folds back; after that it stays a "+"
     and opens only on hover, focus or a tap (owner, 2026-11-19). Counted as played once the bar
     has opened, so a scroll back up before then lets it try again next time; and only from the
     timer, so React's double run of effects in development can't use it up unplayed. */
  React.useEffect(() => {
    if (!show) return;
    const day = homeVisitDay();
    if (!homeMomentDue("quickIntro", day)) return;
    /* The "+" rolls in and settles (520ms), a beat, then the bar springs open (460ms), holds about
       a second, and folds back (owner, 2026-11-19: each step should land before the next). */
    const open = window.setTimeout(() => {
      markHomeMoment("quickIntro", day);
      setIntro(true);
    }, 820);
    const close = window.setTimeout(() => setIntro(false), 820 + 460 + 1000);
    return () => {
      window.clearTimeout(open);
      window.clearTimeout(close);
    };
  }, [show]);
  const barOpen = intro || hover || tapped;
  return (
    <>
      <div
        data-state={state}
        className={cn("qa-fab fixed right-4 z-40 xl:hidden", !show && "pointer-events-none")}
        /* 24px up from the bottom (owner, 2026-11-19: 16px sat too low), plus the home bar. */
        style={{ bottom: "calc(var(--spacing) * 6 + env(safe-area-inset-bottom))" }}
        inert={!show}
      >
        <QuickActionsDrawer>
          <Button
            aria-label={tr("dashboardHome_quickActions")}
            className={cn(
              "h-11 rounded-full px-3 shadow-overlay transition-[gap] duration-300 ease-out motion-reduce:transition-none",
              wide ? "gap-1.5" : "gap-0",
            )}
          >
            <PlusIcon aria-hidden="true" className="size-5" />
            <span
              aria-hidden="true"
              className={cn(
                "overflow-hidden whitespace-nowrap transition-[max-width,opacity] duration-300 ease-out motion-reduce:transition-none",
                wide ? "max-w-32 opacity-100" : "max-w-0 opacity-0",
              )}
            >
              {tr("dashboardHome_quickActions")}
            </span>
          </Button>
        </QuickActionsDrawer>
      </div>

      {/* Desktop: top right. Slides in from the right edge as a "+"; opens into the bar once per
          visit, then on hover (owner, 2026-11-19). The fold is a clip from the whole pill to the circle at its right end, so the
          bar slides shut into the button. The shadow sits on a wrapper (drop-shadow follows the
          clipped shape; a box-shadow on the pill itself was clipped away). */}
      <div
        data-state={state}
        className={cn("qa-bar fixed right-6 z-40 max-xl:hidden", !show && "pointer-events-none")}
        style={{ top }}
        inert={!show}
      >
        <div className="drop-shadow-lg">
          <div
            className="flex items-center rounded-full bg-primary p-1 text-primary-foreground transition-[clip-path] motion-reduce:transition-none"
            /* Opens with a small spring past full width; folds with a plain ease-in-out. The same
               for the one-time opening and for hover. */
            style={{
              clipPath: barOpen
                ? "inset(0 round 9999px)"
                : "inset(0 0 0 calc(100% - 44px) round 9999px)",
              transitionDuration: barOpen ? "460ms" : "320ms",
              transitionTimingFunction: barOpen
                ? "cubic-bezier(0.34, 1.35, 0.64, 1)"
                : "cubic-bezier(0.65, 0, 0.35, 1)",
            }}
            onMouseEnter={() => setHover(true)}
            onMouseLeave={() => {
              setHover(false);
              setTapped(false);
            }}
            onFocus={() => setHover(true)}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHover(false);
            }}
          >
            <nav
              aria-label={tr("dashboardHome_quickActions")}
              inert={!barOpen}
              className="flex items-center divide-x divide-primary-foreground/20 pr-1"
            >
              {START.map(({ label, href, icon: Icon }) => (
                <span key={label} className="flex px-1 first:pl-0">
                  <Button
                    asChild
                    variant="ghost"
                    size="sm"
                    /* A clear lighter wash on hover, readable on the court colour. */
                    className="rounded-full text-primary-foreground hover:bg-primary-foreground/20 hover:text-primary-foreground focus-visible:ring-primary-foreground/50"
                  >
                    <Link href={href} onClick={act[href]}>
                      <Icon data-icon="inline-start" aria-hidden="true" className="opacity-80" />
                      {tr(label)}
                    </Link>
                  </Button>
                </span>
              ))}
            </nav>
            {/* Hover or focus opens it; a tap toggles it for touch (iPad Pro sideways is this size). */}
            <Button
              size="icon"
              aria-label={tr("dashboardHome_quickActions")}
              aria-expanded={barOpen}
              onClick={() => setTapped((t) => !t)}
              className="size-9 shrink-0 rounded-full bg-primary text-primary-foreground hover:bg-primary-foreground/20"
            >
              {/* The wheel: the "+" rolls as the circle travels in and out (quick.css). */}
              <span aria-hidden="true" className="qa-wheel flex">
                <PlusIcon
                  className={cn(
                    "size-5 transition-transform duration-300 motion-reduce:transition-none",
                    barOpen && "rotate-45",
                  )}
                />
              </span>
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}

/**
 * The desktop right column: it scrolls with the page until its own end reaches the bottom of the
 * screen, then stays there while the left column scrolls on (the "sticky sidebar"). A column taller
 * than the screen therefore never hides its end; one shorter than the screen simply sits under the
 * top bar. The stop is worked out from the column's height and the window's, and redone whenever
 * either changes. Below 1280px the cards stack and nothing sticks.
 */
function StickyColumn({ className, children }: { className?: string; children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [top, setTop] = React.useState<number | null>(null);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const wide = window.matchMedia("(min-width: 1280px)");
    const place = () => {
      if (!wide.matches) return setTop(null);
      /* Under the shell's top bar with the page's own 24px gap, or higher if the column is taller
         than the room below the bar: then its end lands 24px above the screen's bottom. */
      const bar =
        document.querySelector<HTMLElement>("[data-slot=app-header], header")?.offsetHeight ?? 0;
      /* Under the floating Quick actions pill (12px below the bar, 44px tall) with the page's gap. */
      setTop(Math.min(bar + 12 + 44 + 24, window.innerHeight - el.offsetHeight - 24));
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(el);
    window.addEventListener("resize", place);
    wide.addEventListener("change", place);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", place);
      wide.removeEventListener("change", place);
    };
  }, []);
  return (
    <div
      ref={ref}
      className={cn(className, "xl:sticky xl:self-start")}
      style={top === null ? undefined : { top }}
    >
      {children}
    </div>
  );
}

/**
 * Today's date as the Hearings home draws it on a desktop: the month above, the day in a white
 * box, the weekday below, in the brand tint that means "today". Still here: no arrows, no scrub,
 * no calendar. Desktops only, as there; phones and iPads keep the date line under the greeting.
 */
function TodayBox({ now }: { now: Date }) {
  const fmt = (o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", ...o }).format(now);
  return (
    <div aria-hidden="true" className="hidden w-20 shrink-0 flex-col items-center gap-1.5 lg:flex">
      {/* ds-typography-allow: the Hearings home's month label, a step under caption (11px). */}
      <p className="text-[0.6875rem] leading-4 font-semibold tracking-wide text-brand-muted-foreground uppercase">
        {fmt({ month: "short", year: "numeric" })}
      </p>
      {/* The cards' own raised shadow, so the date sits on the page like they do (owner, 2026-11-19). */}
      {/* bg-clip-padding, as the Hearings date box (a Button) has: the white stops inside the
          border, so the hairline sits on the page and reads as an outline (owner, Dec 17). */}
      <div className="flex h-18 w-full items-center justify-center rounded-xl border border-hairline bg-card bg-clip-padding text-brand-muted-foreground shadow-raised">
        {/* ds-typography-allow: the Hearings home's date size, larger than the DS display role. */}
        <span className="text-[3.5rem] leading-none font-semibold tracking-tight tabular-nums">
          {fmt({ day: "2-digit" })}
        </span>
      </div>
      <p className="text-body-compact text-muted-foreground">{fmt({ weekday: "long" })}</p>
    </div>
  );
}

/* ── ⑤ Your week ahead ──────────────────────────────────────────────────────── */

/* The bars rise together with a slight ripple across the week (90ms per day), and each count comes
   up out of its bar as the bar settles, 700ms after it starts (owner, 2026-11-19: preferred over a
   strict day-by-day sequence). Bars take 1.1s (week.css). */
const DAY_STEP = 90;
const NUM_AFTER = 700;

function ComingUpCard({ day, entrance }: { day: HomeDay; entrance: boolean }) {
  const t = useTranslations();
  const week = comingUp(HOME_CALENDAR, day);
  const max = Math.max(1, ...week.flatMap((d) => [d.hearings, d.tasks]));
  const hearings = week.reduce((n, d) => n + d.hearings, 0);
  const tasks = week.reduce((n, d) => n + d.tasks, 0);
  const hearingsText = (n: number) =>
    n === 1 ? t("dashboardHome_1Hearing") : t("dashboardHome_countHearings", { count: n });
  const tasksText = (n: number) =>
    n === 1 ? t("dashboardHome_1Task") : t("dashboardHome_countTasks", { count: n });
  /* The bars grow in the first time the card is on screen (week.css), on the visit that plays the
     entrance; otherwise they are drawn in place (data-still). */
  const ref = React.useRef<HTMLDivElement>(null);
  const [play, setPlay] = React.useState(false);
  React.useEffect(() => {
    const el = ref.current;
    if (!el || !entrance) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setPlay(true);
          io.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [entrance]);
  return (
    <Card
      ref={ref}
      data-play={play}
      data-still={!entrance}
      variant="raised"
      role="region"
      aria-labelledby="home-week"
      /* 16px under the title, the next rung up from 12 (owner, 2026-11-19: it felt tight). */
      className="min-w-0 gap-4"
    >
      {/* Title and the week's totals, as Your hearings shows its day's (owner, 2026-11-19: "Coming
          up" said too little). Working days, so not "next 7 days": holidays are skipped. */}
      <CardHeader>
        <CardTitle className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <h2 id="home-week" className="text-body font-semibold">
            {t("dashboardHome_weekTitle")}
          </h2>
          <span className="text-caption font-medium text-muted-foreground tabular-nums">
            {t("dashboardHome_weekTotals", {
              hearings: hearingsText(hearings),
              tasks: tasksText(tasks),
            })}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {/* The bookmarked share is the base of each hearings bar, in full court colour, not a
            mark floating above it (owner, 2026-11-19). */}
        <ul aria-label={t("dashboardHome_legend")} className="flex flex-wrap gap-x-4 gap-y-1">
          {[
            ["bg-chart-1/40", t("dashboardHome_legendHearings")],
            ["bg-chart-1", t("dashboardHome_legendBookmarked")],
            ["bg-muted-foreground/50", t("dashboardHome_legendTasksDue")],
          ].map(([fill, text]) => (
            <li
              key={text}
              className="flex items-center gap-1.5 text-caption font-medium text-muted-foreground"
            >
              {/* The bookmarked share's key is the bookmark itself, in the bar's colour. */}
              {fill === "bg-chart-1" ? (
                <BookmarkIcon aria-hidden="true" className="size-3 fill-current text-chart-1" />
              ) : (
                <span aria-hidden="true" className={cn("size-2.5 rounded-xs", fill)} />
              )}
              {text}
            </li>
          ))}
        </ul>
        <ol aria-label={t("dashboardHome_weekDays")} className="grid h-40 grid-cols-7">
          {week.map((d, i) => {
            const today = i === 0;
            const [dayName, date] = shortDay(d.day).split(" ");
            const weekday = today ? t("dashboardHome_today") : dayName;
            const plain = d.hearings - d.bookmarked;
            return (
              <li key={d.day} className="flex min-w-0 flex-col items-stretch">
                <span className="sr-only">
                  {d.bookmarked
                    ? t("dashboardHome_daySummaryBookmarked", {
                        day: today ? t("dashboardHome_today") : longDay(d.day),
                        hearings: hearingsText(d.hearings),
                        bookmarked: d.bookmarked,
                        tasks: tasksText(d.tasks),
                      })
                    : t("dashboardHome_daySummary", {
                        day: today ? t("dashboardHome_today") : longDay(d.day),
                        hearings: hearingsText(d.hearings),
                        tasks: tasksText(d.tasks),
                      })}
                </span>
                {/* Bars stand on one hairline across the week. */}
                <span
                  aria-hidden="true"
                  className="flex flex-1 items-end justify-center gap-1 border-b border-hairline"
                >
                  {/* Hearings: the bookmarked part at the base, the rest lighter above it. One scale for
                      both bars, so a day reads as "8 hearings and 3 tasks" (owner, 2026-11-19).
                      Any bar is at least 4px so a small day beside a big one still shows; the
                      bookmarked part is always its true share of the bar (flex-grow), never a
                      fixed floor that would overstate it. */}
                  <span className="flex h-full w-3 flex-col items-center justify-end gap-0.5">
                    {/* ds-typography-allow: bar counts a step under caption (11px), owner 2026-11-19. */}
                    <span
                      className="week-num text-[0.6875rem] leading-4 font-semibold tabular-nums"
                      style={{ animationDelay: `${i * DAY_STEP + NUM_AFTER}ms` }}
                    >
                      {d.hearings}
                    </span>
                    <span
                      className="week-bar flex w-full flex-col overflow-hidden rounded-t-xs"
                      style={{
                        height: `calc((100% - 1.25rem) * ${d.hearings / max})`,
                        minHeight: d.hearings ? 4 : 0,
                        animationDelay: `${i * DAY_STEP}ms`,
                      }}
                    >
                      <span className="w-full bg-chart-1/40" style={{ flexGrow: plain }} />
                      {/* Hover the bookmarked part for its count (owner, 2026-11-19); the bar's
                          number is all hearings. Screen readers get it from the day's line above. */}
                      {d.bookmarked ? (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span
                              className="w-full bg-chart-1"
                              style={{ flexGrow: d.bookmarked }}
                            />
                          </TooltipTrigger>
                          <TooltipContent side="right">
                            {d.bookmarked === 1
                              ? t("dashboardHome_1HearingOnBookmarked")
                              : t("dashboardHome_countHearingsOnBookmarked", {
                                  count: d.bookmarked,
                                })}
                          </TooltipContent>
                        </Tooltip>
                      ) : null}
                    </span>
                  </span>
                  <span className="flex h-full w-3 flex-col items-center justify-end gap-0.5">
                    {/* ds-typography-allow: bar counts a step under caption (11px), owner 2026-11-19. */}
                    <span
                      // ds-typography-allow: bar counts a step under caption (11px), owner 2026-11-19.
                      className="week-num text-[0.6875rem] leading-4 font-medium text-muted-foreground tabular-nums"
                      style={{ animationDelay: `${i * DAY_STEP + 45 + NUM_AFTER}ms` }}
                    >
                      {d.tasks}
                    </span>
                    <span
                      className="week-bar w-full rounded-t-xs bg-muted-foreground/50"
                      style={{
                        height: `calc((100% - 1.25rem) * ${d.tasks / max})`,
                        minHeight: d.tasks ? 4 : 0,
                        animationDelay: `${i * DAY_STEP + 45}ms`,
                      }}
                    />
                  </span>
                </span>
                {/* The day, with today in the court tint, as on the Hearings home week strip. */}
                <span
                  aria-hidden="true"
                  className={cn(
                    "mx-0.5 mt-1.5 flex flex-col items-center rounded-md py-0.5 leading-tight",
                    today ? "bg-brand-muted text-brand-muted-foreground" : "text-muted-foreground",
                  )}
                >
                  <span className="text-caption font-medium">{weekday}</span>
                  <span className="text-caption font-semibold tabular-nums">{date}</span>
                </span>
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}
