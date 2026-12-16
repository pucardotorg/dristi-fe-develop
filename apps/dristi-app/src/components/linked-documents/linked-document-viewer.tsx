"use client";

import * as React from "react";
import {
  ChevronDownIcon,
  ChevronUpIcon,
  CornerDownRightIcon,
  DownloadIcon,
  FileXIcon,
  ListIcon,
  Maximize2Icon,
  Minimize2Icon,
  MinusIcon,
  PlusIcon,
  SearchIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { SegmentedControl, SegmentedControlItem } from "@/components/ui/segmented-control";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  ZOOM_FIT,
  ZOOM_MAX,
  ZOOM_MIN,
  clampZoom,
  currentAt,
  filterGroups,
  groupsOf,
  layoutSegments,
  needsFind,
  segmentAt,
  stepFrom,
  settleZoom,
  stepZoom,
  trackPointAt,
  wheelZoomFactor,
  type RunEntry,
  type Segment,
  type SectionBox,
  type StepKey,
} from "@/lib/linked-documents/run";
import { cn } from "@/lib/utils";
import { RunScrollContext } from "./run-scroll";

/**
 * A main document and the documents linked to it, read straight through in one scroll —
 * the main first, then every linked document in case-file order (Linked documents, round
 * 3c option B; owner, 24 Nov 2026).
 *
 * - **The main is the frame.** It opens with a header card (none where the frame around
 *   the viewer already names it); each linked document opens with one quiet line. Main
 *   vs linked is carried by header-vs-line, not colour.
 * - **The current divider sticks** to the top of the well while you read its document;
 *   the next one pushes it up as you cross over.
 * - **Orientation is ambient**: a position map down the well's right edge, one segment
 *   per document sized by its length, the part in view banded. Hover names a segment,
 *   click (or drag) jumps; one tab stop, arrows move document to document.
 * - **Navigation is on demand**: Contents (button, the key C, or a divider's name) slides
 *   a panel over the left of the well with every full name, Find above twelve.
 * - `[` and `]` step to the previous and next document.
 * - **Tools act on the document you are reading** (PDF or Data, Download); zoom acts on
 *   the whole run, so reading on into the next document never changes size. Expand opens
 *   the same run near the size of the window.
 *
 * The paper is the caller's: this component only arranges, follows and jumps. Every
 * reading surface that shows a document with documents linked to it should use it — an
 * application, a bail bond, a process, an order.
 */
export type ViewerDocument = RunEntry & {
  /** What it is, said after its name on the divider: "Application", "Order". */
  kindLabel: string;
  /** The paper. */
  content: React.ReactNode;
  /**
   * What was entered in the form that produced the paper (CFL-21), for a document
   * generated from form data. Without it, the document has only its PDF.
   */
  data?: React.ReactNode;
  /** Save this document; without it, Download is off while it is the one being read. */
  onDownload?: () => void;
  /**
   * What this screen lets you do with this document — Link to order, Mark as evidence,
   * Sign. Shown in the toolbar while it is the one being read, beside Download, so every
   * surface keeps the same viewer and one place for acts on a document.
   */
  actions?: React.ReactNode;
  /**
   * The content lays out its own page sheets, each marked `data-run-page` (a stored PDF,
   * `PdfPages`): the viewer then counts its pages and follows the one you are on. Without
   * it, the content is one sheet.
   */
  paged?: boolean;
};

export type LinkedDocumentViewerHandle = {
  /** Scroll the run so this document's divider sits at the top of the well. */
  jumpTo: (id: string) => void;
};

type Props = {
  documents: ViewerDocument[];
  className?: string;
  /**
   * The frame around the viewer already names the main (a dialog titled with it): the
   * main then opens straight onto its paper, with no header card repeating that name.
   */
  mainNamed?: boolean;
  /** Open on this document, and this page of it (a link straight to a page). */
  initialId?: string;
  initialPage?: number;
  /**
   * Where the reader is, each time the document or page changes — for a screen that keeps
   * it in its URL, so a link opens on the same page.
   */
  onPositionChange?: (position: { id: string; page: number }) => void;
  /**
   * Expand gives the viewer the room beside it: the screen folds its side column away and
   * answers the toggle. A screen with nothing beside the viewer has no Expand.
   */
  expand?: { expanded: boolean; onToggle: () => void };
  /** Scroll the viewer from outside it — a fact that names a linked document. */
  ref?: React.Ref<LinkedDocumentViewerHandle>;
};

/** Where a zoom was aimed, in client pixels; null aims at the middle of the well. */
type ZoomAim = { clientX: number; clientY: number } | null;

/** Where a Safari gesture event happened, when it says. */
function gesturePoint(event: Event): ZoomAim {
  if (!("clientX" in event) || !("clientY" in event)) return null;
  const { clientX, clientY } = event;
  return typeof clientX === "number" && typeof clientY === "number" ? { clientX, clientY } : null;
}

const PAD_END_MIN = 24;
/** A paper's widest at Fit: 48rem, a comfortable reading width. */
const PAPER_MAX = 768;
/** Documents drawn at once on opening, before any is near the view. */
const EAGER = 3;

export function LinkedDocumentViewer({
  documents,
  className,
  mainNamed,
  initialId,
  initialPage,
  onPositionChange,
  expand,
  ref,
}: Props) {
  const t = useTranslations();
  const main = documents[0];
  const hasLinked = documents.length > 1;
  const wellRef = React.useRef<HTMLDivElement>(null);
  const pagesRef = React.useRef<HTMLDivElement>(null);
  const trackRef = React.useRef<HTMLDivElement>(null);
  const trackInnerRef = React.useRef<HTMLDivElement>(null);
  const contentsButtonRef = React.useRef<HTMLButtonElement>(null);
  const jumpLock = React.useRef<{ id: string; timer: number } | null>(null);

  const [current, setCurrent] = React.useState(main?.id ?? "");
  const [segments, setSegments] = React.useState<Segment[]>([]);
  const [band, setBand] = React.useState<{ top: number; height: number } | null>(null);
  const [padEnd, setPadEnd] = React.useState(PAD_END_MIN);
  /* The well's width, so each paper is laid out at a set width that zoom then scales. */
  const [wellWidth, setWellWidth] = React.useState(0);
  const [contentsOpen, setContentsOpen] = React.useState(false);
  const [hover, setHover] = React.useState<{ id: string; y: number } | null>(null);
  const [announcement, setAnnouncement] = React.useState("");
  const [zoom, setZoom] = React.useState(ZOOM_FIT);
  const [views, setViews] = React.useState<Record<string, "pdf" | "data">>({});
  /* Pages of each paged document, and the page being read in the current one. */
  const [pageCounts, setPageCounts] = React.useState<Record<string, number>>({});
  /* Documents whose paper is drawn. A long run (a case file) draws a paper only as it
     nears the view, each held at a sheet's shape until then, so opening it never fetches
     every file at once. Once drawn, a paper stays. The first few and the one opened on are
     drawn from the start. */
  const [drawn, setDrawn] = React.useState<ReadonlySet<string>>(
    () =>
      new Set([
        ...documents.slice(0, EAGER).map((doc) => doc.id),
        ...(initialId ? [initialId] : []),
      ]),
  );
  const draw = React.useCallback((ids: string[]) => {
    setDrawn((old) => (ids.every((id) => old.has(id)) ? old : new Set([...old, ...ids])));
  }, []);
  const [page, setPage] = React.useState(1);

  const runName = main ? fullName(main) : "";
  const byId = React.useCallback(
    (id: string) => documents.find((doc) => doc.id === id),
    [documents],
  );

  /* Where each document sits in the run, read live: papers reflow and load late. */
  const readSections = React.useCallback((): SectionBox[] => {
    const pages = pagesRef.current;
    if (!pages) return [];
    return Array.from(pages.querySelectorAll<HTMLElement>("[data-run-section]")).map((el) => ({
      id: el.dataset.runSection ?? "",
      top: el.offsetTop,
      height: el.offsetHeight,
    }));
  }, []);

  /* Follow the scroll: which document holds the top edge, which dividers are stuck, and
     the band on the map. */
  const follow = React.useCallback(
    (nextSegments?: Segment[]) => {
      const well = wellRef.current;
      if (!well) return;
      const sections = readSections();
      const top = well.scrollTop;
      well.querySelectorAll<HTMLElement>("[data-run-section]").forEach((section) => {
        const divider = section.querySelector<HTMLElement>("[data-run-divider]");
        if (!divider) return;
        /* Stuck: its section began above the edge, and the divider sits on the edge
           (not yet pushed up by the next one). */
        const at = section.offsetTop + divider.offsetTop;
        const stuck = section.offsetTop < top - 0.5 && Math.abs(at - top) <= 0.5;
        divider.dataset.stuck = String(stuck);
      });
      const segs = nextSegments ?? segmentsRef.current;
      if (segs.length) {
        const from = trackPointAt(sections, segs, top);
        const to = trackPointAt(sections, segs, top + well.clientHeight);
        setBand({ top: from - 3, height: Math.max(10, to - from + 6) });
      }
      if (jumpLock.current) return;
      const id = currentAt(sections, top);
      if (id) setCurrent(id);
      /* The page being read: the last one whose top has passed a line a third of the
         way down the well — where the eye reads, not the edge. */
      const section = id
        ? well.querySelector<HTMLElement>(`[data-run-section="${CSS.escape(id)}"]`)
        : null;
      if (section) {
        const line = well.getBoundingClientRect().top + well.clientHeight / 3;
        let at = 1;
        section.querySelectorAll<HTMLElement>("[data-run-page]").forEach((sheet, index) => {
          if (sheet.getBoundingClientRect().top <= line) at = index + 1;
        });
        setPage(at);
      }
    },
    [readSections],
  );

  const segmentsRef = React.useRef<Segment[]>([]);
  const layout = React.useCallback(() => {
    const well = wellRef.current;
    const inner = trackInnerRef.current;
    const sections = readSections();
    if (well && sections.length) {
      const last = sections[sections.length - 1];
      setPadEnd(Math.max(PAD_END_MIN, well.clientHeight - last.height));
    }
    if (well) setWellWidth(well.clientWidth);
    let next: Segment[] = [];
    if (inner && inner.clientHeight > 0 && sections.length === documents.length) {
      next = layoutSegments(
        documents,
        sections.map((section) => section.height),
        inner.clientHeight,
      );
    }
    segmentsRef.current = next;
    setSegments(next);
    if (well) {
      const counts: Record<string, number> = {};
      well.querySelectorAll<HTMLElement>("[data-run-section]").forEach((section) => {
        const pages = section.querySelectorAll("[data-run-page]").length;
        if (pages > 0) counts[section.dataset.runSection ?? ""] = pages;
      });
      setPageCounts((old) => (sameCounts(old, counts) ? old : counts));
    }
    follow(next);
  }, [documents, follow, readSections]);

  React.useLayoutEffect(() => {
    layout();
    const observer = new ResizeObserver(() => layout());
    if (wellRef.current) observer.observe(wellRef.current);
    if (pagesRef.current) {
      observer.observe(pagesRef.current);
      pagesRef.current
        .querySelectorAll("[data-run-section]")
        .forEach((section) => observer.observe(section));
    }
    return () => observer.disconnect();
  }, [layout]);

  React.useEffect(() => {
    const well = wellRef.current;
    if (!well) return;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        follow();
      });
    };
    const onScrollEnd = () => releaseJump();
    well.addEventListener("scroll", onScroll, { passive: true });
    well.addEventListener("scrollend", onScrollEnd);
    return () => {
      well.removeEventListener("scroll", onScroll);
      well.removeEventListener("scrollend", onScrollEnd);
      cancelAnimationFrame(frame);
    };
    // releaseJump only reads refs and calls follow.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [follow]);

  function releaseJump() {
    const lock = jumpLock.current;
    if (lock) {
      window.clearTimeout(lock.timer);
      jumpLock.current = null;
      /* Papers drawn on the way may have changed heights above the target: land on it. */
      const well = wellRef.current;
      const section = well?.querySelector<HTMLElement>(
        `[data-run-section="${CSS.escape(lock.id)}"]`,
      );
      if (well && section) {
        const top = Math.min(well.scrollHeight - well.clientHeight, section.offsetTop);
        if (Math.abs(well.scrollTop - top) > 2) well.scrollTop = top;
      }
    }
    follow();
  }

  const jumpTo = React.useCallback(
    (id: string, options: { smooth?: boolean; announce?: boolean } = {}) => {
      const well = wellRef.current;
      const doc = documents.find((item) => item.id === id);
      const section = well?.querySelector<HTMLElement>(`[data-run-section="${CSS.escape(id)}"]`);
      if (!well || !doc || !section) return;
      draw([id]);
      const top = Math.min(well.scrollHeight - well.clientHeight, section.offsetTop);
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const smooth = options.smooth !== false && !reduced && Math.abs(well.scrollTop - top) > 2;
      /* The index and dividers go straight to the target while the scroll travels. */
      if (jumpLock.current) window.clearTimeout(jumpLock.current.timer);
      jumpLock.current = { id, timer: window.setTimeout(releaseJump, 1200) };
      setCurrent(id);
      if (smooth) well.scrollTo({ top, behavior: "smooth" });
      else {
        well.scrollTop = top;
        releaseJump();
      }
      if (options.announce !== false) {
        setAnnouncement(t("linkedDocuments_nowReading", { name: fullName(doc) }));
      }
    },
    // releaseJump only reads refs and calls follow.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [documents, t],
  );

  React.useImperativeHandle(ref, () => ({ jumpTo: (id: string) => jumpTo(id) }), [jumpTo]);

  /* Draw papers as they near the view: within a screen and a half of it. */
  React.useEffect(() => {
    const well = wellRef.current;
    if (!well) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const ids = entries
          .filter((entry) => entry.isIntersecting)
          .map((entry) =>
            entry.target instanceof HTMLElement ? (entry.target.dataset.runSection ?? "") : "",
          );
        if (ids.length) draw(ids);
      },
      { root: well, rootMargin: "150% 0px" },
    );
    well.querySelectorAll("[data-run-section]").forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [documents, draw]);

  /* Open where a link says: on its document once the run is laid out far enough (its end
     padding in place) for it to reach the top, then on its page once that page exists. */
  const pendingInitial = React.useRef(
    initialId && documents.some((doc) => doc.id === initialId)
      ? { id: initialId, page: initialPage ?? 1, landed: initialId === main?.id }
      : null,
  );
  React.useLayoutEffect(() => {
    const pending = pendingInitial.current;
    const well = wellRef.current;
    if (!pending || !well) return;
    const section = well.querySelector<HTMLElement>(
      `[data-run-section="${CSS.escape(pending.id)}"]`,
    );
    if (!section) return;
    if (!pending.landed) {
      if (well.scrollHeight - well.clientHeight < section.offsetTop - 1) return;
      pending.landed = true;
      jumpTo(pending.id, { smooth: false, announce: false });
    }
    if (pending.page <= 1) {
      pendingInitial.current = null;
      return;
    }
    if (section.querySelectorAll("[data-run-page]").length < pending.page) return;
    pendingInitial.current = null;
    jumpToPage(pending.id, pending.page, false);
  });

  /* Tell the screen where the reader is, once per change of document or page. */
  const reportPosition = React.useEffectEvent((id: string, at: number) =>
    onPositionChange?.({ id, page: at }),
  );
  React.useEffect(() => {
    if (pendingInitial.current) return;
    reportPosition(current, page);
  }, [current, page]);

  /* A page of a paged document to the top of the well, under its stuck line. */
  function jumpToPage(id: string, number: number, smooth = true) {
    const well = wellRef.current;
    const section = well?.querySelector<HTMLElement>(`[data-run-section="${CSS.escape(id)}"]`);
    const sheets = section?.querySelectorAll<HTMLElement>("[data-run-page]");
    if (!well || !section || !sheets?.length) return;
    const sheet = sheets[Math.max(0, Math.min(sheets.length - 1, number - 1))];
    const divider = section.querySelector<HTMLElement>("[data-run-divider]");
    const top =
      well.scrollTop +
      sheet.getBoundingClientRect().top -
      well.getBoundingClientRect().top -
      (divider?.offsetHeight ?? 0) -
      8;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    well.scrollTo({ top, behavior: smooth && !reduced ? "smooth" : "auto" });
    setPage(number);
  }

  /* ------------------------------------------------------------------------ zoom */

  /* Zoom keeps the aimed point still: the spot under the cursor, between the fingers or
     at the tap stays where it was on screen (the DS DocumentViewer's rule). The island
     and the keys aim at the middle of the well. The point is held as a fraction of the
     way through its document, since papers scale and their dividers do not. */
  const zoomRef = React.useRef(zoom);
  const zoomAnchor = React.useRef<{
    id: string;
    through: number;
    offsetY: number;
    offsetX: number;
    x: number;
    width: number;
  } | null>(null);
  const changeZoom = React.useCallback(
    (next: (zoom: number) => number, aim: ZoomAim = null) => {
      const to = clampZoom(next(zoomRef.current));
      if (to === zoomRef.current) return;
      zoomRef.current = to;
      const well = wellRef.current;
      /* Several changes in one frame keep the first anchor: it was read before any moved. */
      if (well && !zoomAnchor.current) {
        const box = well.getBoundingClientRect();
        const offsetY = aim
          ? Math.min(well.clientHeight, Math.max(0, aim.clientY - box.top))
          : well.clientHeight / 2;
        const offsetX = aim
          ? Math.min(well.clientWidth, Math.max(0, aim.clientX - box.left))
          : well.clientWidth / 2;
        const sections = readSections();
        const y = well.scrollTop + offsetY;
        const section = sections.find((item) => item.id === currentAt(sections, y));
        if (section) {
          zoomAnchor.current = {
            id: section.id,
            through: section.height > 0 ? (y - section.top) / section.height : 0,
            offsetY,
            offsetX,
            x: well.scrollLeft + offsetX,
            width: well.scrollWidth,
          };
        }
      }
      setZoom(to);
    },
    [readSections],
  );
  React.useLayoutEffect(() => {
    const anchor = zoomAnchor.current;
    const well = wellRef.current;
    zoomAnchor.current = null;
    if (!anchor || !well) return;
    const section = readSections().find((item) => item.id === anchor.id);
    if (section) {
      well.scrollTop = section.top + anchor.through * section.height - anchor.offsetY;
    }
    if (anchor.width > 0) {
      well.scrollLeft = (anchor.x * well.scrollWidth) / anchor.width - anchor.offsetX;
    }
  }, [zoom, readSections]);

  /* Every way to zoom with a hand: ctrl/cmd + scroll and a trackpad pinch (wheel events
     with ctrl set), Safari's own gesture events, two fingers on a touch screen, and a
     double tap there to go between Fit and 2×. Caught by hand, not through React, whose
     listeners are passive and cannot stop the browser zooming the whole page. */
  React.useEffect(() => {
    const well = wellRef.current;
    if (!well) return;
    let pinch: { distance: number; zoom: number } | null = null;
    let gestureZoom = ZOOM_FIT;
    let tap: { x: number; y: number; time: number } | null = null;
    let lastTap: { x: number; y: number; time: number } | null = null;

    function onWheel(event: WheelEvent) {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const factor = wheelZoomFactor(event.deltaY);
      changeZoom((zoom) => settleZoom(zoom, zoom * factor), event);
    }
    /* Safari (a Mac trackpad, and iOS alongside touch events: there the touch pinch
       below drives the zoom, and these only stop the page zooming). */
    function onGestureStart(event: Event) {
      event.preventDefault();
      gestureZoom = zoomRef.current;
    }
    function onGestureChange(event: Event) {
      event.preventDefault();
      if (pinch || !("scale" in event) || typeof event.scale !== "number") return;
      const scale = event.scale;
      changeZoom((zoom) => settleZoom(zoom, gestureZoom * scale), gesturePoint(event));
    }
    function onTouchStart(event: TouchEvent) {
      if (event.touches.length === 2) {
        const [a, b] = [event.touches[0], event.touches[1]];
        pinch = {
          distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
          zoom: zoomRef.current,
        };
        tap = null;
      } else if (event.touches.length === 1) {
        const touch = event.touches[0];
        tap = { x: touch.clientX, y: touch.clientY, time: event.timeStamp };
      } else {
        tap = null;
      }
    }
    function onTouchMove(event: TouchEvent) {
      if (pinch && event.touches.length === 2) {
        if (event.cancelable) event.preventDefault();
        const [a, b] = [event.touches[0], event.touches[1]];
        const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        const from = pinch;
        if (from.distance > 0) {
          changeZoom((zoom) => settleZoom(zoom, (from.zoom * distance) / from.distance), {
            clientX: (a.clientX + b.clientX) / 2,
            clientY: (a.clientY + b.clientY) / 2,
          });
        }
      } else if (tap) {
        const touch = event.touches[0];
        if (Math.hypot(touch.clientX - tap.x, touch.clientY - tap.y) > 10) tap = null;
      }
    }
    function onTouchEnd(event: TouchEvent) {
      if (event.touches.length < 2) pinch = null;
      const down = tap;
      tap = null;
      if (!down || event.touches.length > 0 || event.timeStamp - down.time > 300) return;
      const at = { x: down.x, y: down.y, time: event.timeStamp };
      if (
        lastTap &&
        at.time - lastTap.time < 300 &&
        Math.hypot(at.x - lastTap.x, at.y - lastTap.y) < 30
      ) {
        if (event.cancelable) event.preventDefault();
        lastTap = null;
        changeZoom((zoom) => (zoom === ZOOM_FIT ? 2 : ZOOM_FIT), {
          clientX: at.x,
          clientY: at.y,
        });
      } else {
        lastTap = at;
      }
    }

    well.addEventListener("wheel", onWheel, { passive: false });
    well.addEventListener("gesturestart", onGestureStart);
    well.addEventListener("gesturechange", onGestureChange);
    well.addEventListener("gestureend", onGestureChange);
    well.addEventListener("touchstart", onTouchStart, { passive: true });
    well.addEventListener("touchmove", onTouchMove, { passive: false });
    well.addEventListener("touchend", onTouchEnd, { passive: false });
    well.addEventListener("touchcancel", onTouchEnd);
    return () => {
      well.removeEventListener("wheel", onWheel);
      well.removeEventListener("gesturestart", onGestureStart);
      well.removeEventListener("gesturechange", onGestureChange);
      well.removeEventListener("gestureend", onGestureChange);
      well.removeEventListener("touchstart", onTouchStart);
      well.removeEventListener("touchmove", onTouchMove);
      well.removeEventListener("touchend", onTouchEnd);
      well.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [changeZoom]);

  const reading = byId(current) ?? main;
  const view = reading?.data ? (views[reading.id] ?? "pdf") : "pdf";

  const step = (key: StepKey, options?: { announce?: boolean; smooth?: boolean }) => {
    const next = stepFrom(documents, current, key);
    if (next !== current) jumpTo(next, options);
  };

  function closeContents(refocus: boolean) {
    setContentsOpen(false);
    if (refocus) contentsButtonRef.current?.focus({ preventScroll: true });
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target;
    /* Keys from Expand's viewer reach this one through the portal; they are its own. */
    if (target instanceof Node && !event.currentTarget.contains(target)) return;
    if (target instanceof HTMLElement && target.closest("input, textarea, [contenteditable]")) {
      return;
    }
    if (event.key === "[" || event.key === "]") {
      event.preventDefault();
      step(event.key === "[" ? "previous" : "next");
    } else if ((event.key === "c" || event.key === "C") && hasLinked) {
      event.preventDefault();
      if (contentsOpen) closeContents(true);
      else setContentsOpen(true);
    } else if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      changeZoom((value) => stepZoom(value, 1));
    } else if (event.key === "-") {
      event.preventDefault();
      changeZoom((value) => stepZoom(value, -1));
    } else if (event.key === "0") {
      event.preventDefault();
      changeZoom(() => ZOOM_FIT);
    }
  }

  /* ---------------------------------------------------------------- position map */

  function trackY(clientY: number): number {
    const inner = trackInnerRef.current;
    return inner ? clientY - inner.getBoundingClientRect().top : 0;
  }

  const dragging = React.useRef(false);
  function onTrackPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    const hit = segmentAt(segmentsRef.current, trackY(event.clientY));
    if (!hit) return;
    event.preventDefault();
    dragging.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    trackRef.current?.focus({ preventScroll: true });
    jumpTo(hit.id);
  }
  function onTrackPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const y = trackY(event.clientY);
    const hit = segmentAt(segmentsRef.current, y);
    setHover(hit ? { id: hit.id, y: hit.top + hit.height / 2 } : null);
    if (dragging.current && hit && hit.id !== current) {
      jumpTo(hit.id, { smooth: false, announce: false });
    }
  }
  function onTrackPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    dragging.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  const TRACK_KEYS: Record<string, StepKey> = {
    ArrowDown: "next",
    ArrowRight: "next",
    ArrowUp: "previous",
    ArrowLeft: "previous",
    Home: "first",
    End: "last",
    PageDown: "pageDown",
    PageUp: "pageUp",
  };
  const [trackKeyed, setTrackKeyed] = React.useState(false);
  function onTrackKeyDown(event: React.KeyboardEvent) {
    const key = TRACK_KEYS[event.key];
    if (!key) return;
    event.preventDefault();
    setTrackKeyed(true);
    /* The listbox announces the option through aria-activedescendant. */
    step(key, { announce: false });
  }

  const tipId = hover?.id ?? (trackKeyed ? current : null);
  const tipDoc = tipId ? byId(tipId) : undefined;
  const tipSegment = tipId ? segments.find((segment) => segment.id === tipId) : undefined;

  if (!main) return null;

  const runStyle: React.CSSProperties & { "--run-well"?: string } = {
    paddingBottom: padEnd,
    ...(wellWidth ? { "--run-well": `${wellWidth}px` } : {}),
  };

  return (
    <div
      data-slot="linked-document-viewer"
      className={cn("flex min-h-0 min-w-0 flex-col bg-surface-sunken", className)}
      onKeyDown={onKeyDown}
    >
      <TooltipProvider>
        <div className="flex h-12 shrink-0 items-center gap-1 overflow-x-auto border-b border-hairline bg-card px-2 [scrollbar-width:none]">
          {hasLinked ? (
            <>
              <Button
                ref={contentsButtonRef}
                type="button"
                variant="ghost"
                aria-haspopup="dialog"
                aria-expanded={contentsOpen}
                aria-keyshortcuts="C"
                onClick={() => (contentsOpen ? closeContents(false) : setContentsOpen(true))}
                className="shrink-0 px-3 aria-expanded:bg-accent-strong"
              >
                <ListIcon aria-hidden className="text-muted-foreground" />
                {/* On a phone the bar keeps every tool by showing Contents as its icon. */}
                <span className="max-sm:sr-only">{t("linkedDocuments_contents")}</span>
              </Button>
              <Separator
                orientation="vertical"
                className="mx-1 data-[orientation=vertical]:h-5 data-[orientation=vertical]:self-center"
              />
            </>
          ) : null}

          {/* PDF or Data, for the document being read; off for one with no form behind it. */}
          <SegmentedControl
            type="single"
            size="compact"
            value={view}
            disabled={!reading?.data}
            onValueChange={(next) => {
              if (reading && (next === "pdf" || next === "data")) {
                setViews((all) => ({ ...all, [reading.id]: next }));
              }
            }}
            aria-label={t("linkedDocuments_viewAs", { name: reading ? fullName(reading) : "" })}
            className="shrink-0"
          >
            <SegmentedControlItem value="pdf">{t("linkedDocuments_pdf")}</SegmentedControlItem>
            <SegmentedControlItem value="data">{t("linkedDocuments_data")}</SegmentedControlItem>
          </SegmentedControl>

          {/* Pages are counted only where they are real: a stored PDF's. The count is also
              the way to a page: step a page, or type one. */}
          {reading?.paged && pageCounts[reading.id] ? (
            <PageControl
              page={Math.min(page, pageCounts[reading.id])}
              count={pageCounts[reading.id]}
              name={fullName(reading)}
              onPage={(next) => jumpToPage(reading.id, next)}
            />
          ) : null}

          <span className="flex-1" />

          {expand ? (
            <ToolButton
              label={expand.expanded ? t("linkedDocuments_collapse") : t("linkedDocuments_expand")}
              pressed={expand.expanded}
              onClick={expand.onToggle}
            >
              {expand.expanded ? <Minimize2Icon aria-hidden /> : <Maximize2Icon aria-hidden />}
            </ToolButton>
          ) : null}
          {reading?.actions ? (
            <div className="flex shrink-0 items-center gap-1">{reading.actions}</div>
          ) : null}
          <ToolButton
            label={t("linkedDocuments_downloadName", {
              name: reading ? fullName(reading) : "",
            })}
            disabled={!reading?.onDownload || reading.missing}
            onClick={() => reading?.onDownload?.()}
          >
            <DownloadIcon aria-hidden />
          </ToolButton>
        </div>

        <div className="relative flex min-h-0 min-w-0 flex-1">
          {contentsOpen ? (
            <ContentsPanel
              documents={documents}
              current={current}
              runName={runName}
              onChoose={(id) => {
                setContentsOpen(false);
                jumpTo(id);
                wellRef.current?.focus({ preventScroll: true });
              }}
              onClose={closeContents}
              ignore={contentsButtonRef}
            />
          ) : null}

          <div
            ref={wellRef}
            role="region"
            aria-label={hasLinked ? t("linkedDocuments_runLabel", { name: runName }) : runName}
            tabIndex={0}
            className={cn(
              "min-h-0 min-w-0 flex-1 touch-pan-x touch-pan-y overflow-auto bg-surface-sunken outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
              hasLinked && "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
            )}
          >
            <RunScrollContext value={wellRef}>
              <div
                ref={pagesRef}
                /* As wide as the widest paper, so a zoomed run scrolls across as one;
                   the dividers keep to the visible width (--run-well) and stay put. */
                className="relative flex min-w-fit flex-col"
                style={runStyle}
              >
                {documents.map((doc, index) => (
                  <RunSection
                    key={doc.id}
                    doc={doc}
                    isMain={index === 0}
                    mainNamed={mainNamed}
                    zoom={zoom}
                    wellWidth={wellWidth}
                    view={doc.data ? (views[doc.id] ?? "pdf") : "pdf"}
                    pages={pageCounts[doc.id]}
                    drawn={drawn.has(doc.id)}
                    linkedCount={documents.length - 1}
                    contentsOpen={contentsOpen}
                    onOpenContents={
                      hasLinked
                        ? () => {
                            setContentsOpen(true);
                          }
                        : undefined
                    }
                  />
                ))}
              </div>
            </RunScrollContext>
          </div>

          {/* Zoom floats on the document, bottom right and clear of the position map, as
            on the product's PDF viewer: the bar above keeps to moving around the run and
            acting on a document, and zoom reaches a phone too. */}
          <ZoomIsland
            zoom={zoom}
            onZoom={(next) => changeZoom(next)}
            className={hasLinked ? "end-9" : "end-3"}
          />

          {hasLinked ? (
            <div
              ref={trackRef}
              role="listbox"
              tabIndex={0}
              aria-label={t("linkedDocuments_position", { name: runName })}
              aria-activedescendant={`run-seg-${domId(current)}`}
              onKeyDown={onTrackKeyDown}
              onBlur={() => setTrackKeyed(false)}
              onPointerDown={onTrackPointerDown}
              onPointerMove={onTrackPointerMove}
              onPointerUp={onTrackPointerUp}
              onPointerLeave={() => setHover(null)}
              className="relative w-6 shrink-0 cursor-pointer touch-none border-l border-hairline bg-surface-sunken py-3 outline-none before:absolute before:inset-y-0 before:-left-4 before:w-4 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            >
              <div ref={trackInnerRef} className="relative h-full">
                {band ? (
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0.5 rounded-sm bg-accent-strong ring-1 ring-hairline"
                    style={{ top: band.top, height: band.height }}
                  />
                ) : null}
                {documents.map((doc, index) => {
                  const segment = segments.find((item) => item.id === doc.id);
                  const selected = doc.id === current;
                  const hovered = hover?.id === doc.id;
                  return (
                    <div
                      key={doc.id}
                      id={`run-seg-${domId(doc.id)}`}
                      role="option"
                      aria-selected={selected}
                      aria-label={
                        fullName(doc) + (doc.missing ? t("linkedDocuments_notOnFile") : "")
                      }
                      className={cn(
                        "absolute rounded-xs",
                        index === 0 ? "left-1.5 w-3 bg-input" : "left-2 w-2 bg-border",
                        hovered && (index === 0 ? "bg-foreground" : "bg-muted-foreground"),
                        selected && "bg-foreground",
                      )}
                      style={
                        segment ? { top: segment.top, height: segment.height } : { display: "none" }
                      }
                    />
                  );
                })}
              </div>
            </div>
          ) : null}

          {tipDoc && tipSegment ? (
            <div
              aria-hidden
              className="pointer-events-none absolute right-10 z-20 max-w-80 -translate-y-1/2 rounded-md bg-foreground px-3 py-1 text-body-compact text-background shadow-overlay"
              /* 12px: the track's own top padding, so the tip centres on its segment. */
              style={{ top: tipSegment.top + tipSegment.height / 2 + 12 }}
            >
              {fullName(tipDoc)}
            </div>
          ) : null}
        </div>

        <p aria-live="polite" className="sr-only">
          {announcement}
        </p>
      </TooltipProvider>
    </div>
  );
}

function RunSection({
  doc,
  isMain,
  mainNamed,
  zoom,
  wellWidth,
  view,
  pages,
  drawn,
  linkedCount,
  contentsOpen,
  onOpenContents,
}: {
  doc: ViewerDocument;
  isMain: boolean;
  mainNamed?: boolean;
  zoom: number;
  /** The well's inner width, once measured. */
  wellWidth: number;
  view: "pdf" | "data";
  /** A paged document's page count, once its pages are laid out. */
  pages?: number;
  /** Near enough the view to draw its paper; until then a blank sheet holds its place. */
  drawn: boolean;
  linkedCount: number;
  contentsOpen: boolean;
  onOpenContents?: () => void;
}) {
  const t = useTranslations();
  const headingId = `run-h-${domId(doc.id)}`;
  /* The paper is laid out at Fit's width in pixels — the room between its margins, up to
     a reading width of 48rem — and zoom scales that. A width in percent would be
     resolved again at every zoom and the paper would re-wrap its text larger inside the
     same width (a phone never got wider than the screen); a set width magnifies it, and
     the well scrolls across. */
  const margins = isMain ? 48 : 56;
  const paperWidth = wellWidth > margins ? Math.min(PAPER_MAX, wellWidth - margins) : undefined;
  const paperStyle = paperWidth ? { zoom, width: paperWidth } : { zoom };
  const name = (
    <>
      {doc.number ? (
        <span className="me-1.5 font-normal text-muted-foreground tabular-nums">{doc.number}</span>
      ) : null}
      {doc.name}
    </>
  );
  const nameControl = onOpenContents ? (
    <button
      type="button"
      onClick={onOpenContents}
      aria-haspopup="dialog"
      aria-expanded={contentsOpen}
      title={fullName(doc)}
      className="block max-w-full truncate rounded-sm text-start underline decoration-transparent underline-offset-3 outline-none hover:decoration-border focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {name}
    </button>
  ) : (
    <span className="block truncate">{name}</span>
  );

  return (
    <section
      data-run-section={doc.id}
      aria-labelledby={isMain && mainNamed ? undefined : headingId}
      aria-label={isMain && mainNamed ? fullName(doc) : undefined}
      className="relative"
    >
      {isMain && mainNamed ? null : isMain ? (
        <div
          data-run-divider
          className="sticky top-0 left-0 z-3 w-(--run-well) bg-surface-sunken px-2 pt-2"
        >
          <div className="flex min-h-14 min-w-0 flex-col justify-center rounded-lg border border-hairline bg-card px-3 py-2 shadow-raised">
            <h3 id={headingId} className="min-w-0 text-body font-semibold text-foreground">
              {nameControl}
            </h3>
            <p className="truncate text-body-compact text-muted-foreground">
              {doc.kindLabel}
              {pages ? ` · ${pageCountLabel(t, pages)}` : null}
              {linkedCount > 0
                ? ` · ${t("linkedDocuments_linkedCount", { count: linkedCount })}`
                : null}
            </p>
          </div>
        </div>
      ) : (
        /* The linked line: a band ruled above and below, so each linked document reads as
           a section of its own. Stuck under the toolbar, the toolbar's rule is its top. The
           corner arrow says it hangs under the main. */
        <div
          data-run-divider
          className="group/divider sticky top-0 left-0 z-3 w-(--run-well) border-y border-hairline bg-surface-sunken ps-6 pe-2 data-[stuck=true]:border-t-transparent"
        >
          <div className="flex min-h-9 min-w-0 items-center gap-2 py-1.5 text-body-compact whitespace-nowrap">
            <CornerDownRightIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            <span className="flex min-w-0 items-baseline">
              <h3 id={headingId} className="min-w-0 shrink font-medium text-foreground">
                {nameControl}
              </h3>
              <span className="shrink-0 text-muted-foreground">
                {"\u00a0·\u00a0"}
                {doc.kindLabel}
                {pages ? `\u00a0·\u00a0${pageCountLabel(t, pages)}` : null}
              </span>
            </span>
          </div>
        </div>
      )}
      <div
        className={cn(
          "flex flex-col items-center-safe gap-4 pt-4 pb-6 pe-6",
          isMain ? "ps-6" : "ps-8",
        )}
      >
        {doc.missing ? (
          <MissingPaper />
        ) : !drawn ? (
          <div
            aria-hidden
            className={cn(
              "aspect-[1/1.414] shrink-0 rounded-md bg-paper ring-1 ring-hairline",
              !paperWidth && "w-full max-w-3xl",
            )}
            style={paperStyle}
          />
        ) : (
          /* One sheet resting on the well: a hairline edge, and the raised shadow with the
             overlay's soft fall under it, so it lifts off the well without floating like a
             menu. A paged document lays out its own sheets, a gap between each. Zoom
             scales the laid-out paper. */
          <div
            className={cn(
              "shrink-0",
              !paperWidth && "w-full max-w-3xl",
              !(doc.paged && view === "pdf") &&
                "rounded-md shadow-[var(--shadow-raised),var(--shadow-overlay)] ring-1 ring-hairline",
            )}
            style={paperStyle}
          >
            {view === "data" && doc.data ? doc.data : doc.content}
          </div>
        )}
      </div>
    </section>
  );
}

function MissingPaper() {
  const t = useTranslations();
  return (
    <div className="flex w-full max-w-3xl flex-col items-center gap-2 rounded-lg border border-dashed border-input px-6 py-12 text-center">
      <FileXIcon aria-hidden className="size-6 text-muted-foreground" />
      <p className="text-body-compact font-medium text-foreground">
        {t("linkedDocuments_notOnFileTitle")}
      </p>
    </div>
  );
}

/**
 * Contents: the main on top, named and kinded like the header it is; the linked documents
 * hang beneath it on a rail, each kind a quiet label over its documents, so the main is
 * the one heading and a kind never outranks it. Full names wrap; the current one carries
 * a 2px bar. Not a modal — it lies over the left of the
 * well, and Escape, a click outside or a choice closes it.
 */
function ContentsPanel({
  documents,
  current,
  runName,
  onChoose,
  onClose,
  ignore,
}: {
  documents: ViewerDocument[];
  current: string;
  runName: string;
  onChoose: (id: string) => void;
  onClose: (refocus: boolean) => void;
  /** The trigger: a click on it toggles, it is not "outside". */
  ignore: React.RefObject<HTMLElement | null>;
}) {
  const t = useTranslations();
  const panelRef = React.useRef<HTMLDivElement>(null);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [query, setQuery] = React.useState("");
  const find = needsFind(documents);
  const groups = filterGroups(groupsOf(documents), query);
  const found = groups.reduce((sum, group) => sum + group.items.length, 0);
  const main = documents[0];
  const rows: ViewerDocument[] = [...(query ? [] : [main]), ...groups.flatMap((g) => g.items)].map(
    (entry) => documents.find((doc) => doc.id === entry.id) ?? main,
  );
  const [active, setActive] = React.useState(current);

  /* Opens scrolled to the document you are reading, with focus on it (or on Find). */
  React.useLayoutEffect(() => {
    const panel = panelRef.current;
    const scroll = scrollRef.current;
    const row = panel?.querySelector<HTMLElement>("[aria-current='true']");
    if (scroll && row) scroll.scrollTop = Math.max(0, row.offsetTop - scroll.clientHeight / 3);
    (row ?? panel?.querySelector<HTMLElement>("[data-contents-row]"))?.focus({
      preventScroll: true,
    });
  }, []);

  React.useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (panelRef.current?.contains(target) || ignore.current?.contains(target)) return;
      onClose(false);
    };
    /* Escape closes Contents, not the dialog around it. The dialog listens on the
       document while capturing, so this listens on the window, earlier still, and marks
       the key handled (a handled Escape does not dismiss the dialog). */
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      if (event.target instanceof HTMLInputElement && query) setQuery("");
      else onClose(true);
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onEscape, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onEscape, true);
    };
  }, [ignore, onClose, query]);

  function focusRow(id: string) {
    setActive(id);
    panelRef.current
      ?.querySelector<HTMLElement>(`[data-contents-row="${CSS.escape(id)}"]`)
      ?.focus();
  }

  function onKeyDown(event: React.KeyboardEvent) {
    const inFind = event.target instanceof HTMLInputElement;
    const ids = rows.map((row) => row.id);
    const at = inFind ? -1 : ids.indexOf(active);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      const next = ids[Math.min(ids.length - 1, at + 1)];
      if (next) focusRow(next);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (at > 0) focusRow(ids[at - 1]);
    } else if (!inFind && event.key === "Home") {
      event.preventDefault();
      if (ids[0]) focusRow(ids[0]);
    } else if (!inFind && event.key === "End") {
      event.preventDefault();
      if (ids.length) focusRow(ids[ids.length - 1]);
    } else if (inFind && event.key === "Enter") {
      event.preventDefault();
      if (ids[0]) onChoose(ids[0]);
    } else if (event.key === "Tab") {
      onClose(false);
    }
    /* C typed into Find is text, not the shortcut. */
    if (inFind) event.stopPropagation();
  }

  const rowButton = (doc: ViewerDocument, isMain: boolean) => {
    const isCurrent = doc.id === current;
    return (
      <li key={doc.id}>
        <button
          type="button"
          data-contents-row={doc.id}
          tabIndex={doc.id === active ? 0 : -1}
          aria-current={isCurrent ? "true" : undefined}
          onClick={() => onChoose(doc.id)}
          onFocus={() => setActive(doc.id)}
          className={cn(
            "relative grid min-h-10 w-full grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 rounded-md ps-3 pe-2 text-start text-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
            isMain ? "py-2 text-body" : "py-2 text-body-compact",
            isCurrent &&
              "bg-accent before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-foreground",
          )}
        >
          <span className="flex min-w-0 flex-col wrap-anywhere">
            <span className={isMain ? "font-semibold" : undefined}>
              <Highlight text={doc.name} query={isMain ? "" : query} />
            </span>
            {isMain ? (
              <span className="text-body-compact text-muted-foreground">
                {doc.kindLabel}
                {documents.length > 1
                  ? ` · ${t("linkedDocuments_linkedCount", { count: documents.length - 1 })}`
                  : null}
              </span>
            ) : null}
            {doc.missing ? <span className="sr-only">{t("linkedDocuments_notOnFile")}</span> : null}
          </span>
          <span className="flex items-center gap-1.5 font-normal whitespace-nowrap text-muted-foreground tabular-nums">
            {doc.missing ? <FileXIcon aria-hidden className="size-4" /> : null}
            {doc.number ? <Highlight text={doc.number} query={isMain ? "" : query} /> : null}
          </span>
        </button>
      </li>
    );
  };

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label={t("linkedDocuments_contentsOf", { name: runName })}
      onKeyDown={onKeyDown}
      className="absolute inset-y-0 left-0 z-10 flex w-80 max-w-[calc(100%-2.5rem)] flex-col border-e border-hairline bg-popover shadow-overlay motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-left-3"
    >
      {find ? (
        <div className="shrink-0 px-2 pt-2">
          <InputGroup>
            <InputGroupAddon>
              <SearchIcon aria-hidden />
            </InputGroupAddon>
            <InputGroupInput
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("linkedDocuments_find")}
              aria-label={t("linkedDocuments_findIn", { name: runName })}
              autoComplete="off"
              spellCheck={false}
            />
          </InputGroup>
        </div>
      ) : null}
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pt-2 pb-4"
      >
        {query ? (
          <p
            aria-live="polite"
            className="px-3 pt-2 text-body-compact text-muted-foreground tabular-nums"
          >
            {found
              ? t("linkedDocuments_found", { count: found })
              : t("linkedDocuments_nothingFound")}
          </p>
        ) : null}
        <ul role="list" className="flex flex-col">
          {query ? null : rowButton(main, true)}
          {/* The linked documents hang under the main on a rail. */}
          <li className={cn("flex flex-col", !query && "ms-3 mt-1 border-s border-hairline ps-1")}>
            <ul role="list" className="flex flex-col">
              {groups.map((group, index) => (
                <li key={group.name} className="flex flex-col">
                  <div
                    id={`contents-group-${index}`}
                    className={cn(
                      "flex items-baseline gap-1.5 px-3 pb-0.5 text-body-compact text-muted-foreground",
                      index === 0 ? "pt-2" : "pt-4",
                    )}
                  >
                    {group.name}
                    <span className="tabular-nums">{group.items.length}</span>
                  </div>
                  <ul
                    role="list"
                    aria-labelledby={`contents-group-${index}`}
                    className="flex flex-col"
                  >
                    {group.items.map((item) => {
                      const doc = documents.find((d) => d.id === item.id);
                      return doc ? rowButton(doc, false) : null;
                    })}
                  </ul>
                </li>
              ))}
            </ul>
          </li>
        </ul>
      </div>
    </div>
  );
}

function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim().toLowerCase();
  const at = q ? text.toLowerCase().indexOf(q) : -1;
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark className="rounded-xs bg-accent-strong text-foreground">
        {text.slice(at, at + q.length)}
      </mark>
      {text.slice(at + q.length)}
    </>
  );
}

function pageCountLabel(t: ReturnType<typeof useTranslations>, count: number): string {
  return count === 1 ? t("linkedDocuments_onePage") : t("linkedDocuments_pages", { count });
}

function sameCounts(a: Record<string, number>, b: Record<string, number>): boolean {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => a[key] === b[key]);
}

function fullName(doc: RunEntry): string {
  return doc.number ? `${doc.number} ${doc.name}` : doc.name;
}

function domId(id: string): string {
  return id.replace(/[^\w-]/g, "-");
}

/**
 * The run's zoom: out, the level (press for Fit), in. 40px targets on a touch screen.
 * The keys + - 0 do the same from anywhere in the viewer.
 */
function ZoomIsland({
  zoom,
  onZoom,
  className,
}: {
  zoom: number;
  onZoom: (next: (zoom: number) => number) => void;
  className?: string;
}) {
  const t = useTranslations();
  const percent = Math.round(zoom * 100);
  return (
    <div
      role="toolbar"
      aria-label={t("linkedDocuments_zoom")}
      className={cn(
        "absolute bottom-3 z-10 flex items-center gap-0.5 rounded-lg border border-hairline bg-card p-0.5 shadow-raised",
        className,
      )}
    >
      <IslandButton
        label={t("linkedDocuments_zoomOut")}
        keys="-"
        disabled={zoom <= ZOOM_MIN}
        onClick={() => onZoom((value) => stepZoom(value, -1))}
      >
        <MinusIcon aria-hidden />
      </IslandButton>
      <Button
        type="button"
        variant="ghost"
        size="xs"
        aria-keyshortcuts="0"
        className="w-12 tabular-nums pointer-coarse:h-10 pointer-coarse:w-14"
        aria-label={
          zoom === ZOOM_FIT
            ? t("linkedDocuments_fitToWidth")
            : t("linkedDocuments_zoomLevelReset", { percent })
        }
        onClick={() => onZoom(() => ZOOM_FIT)}
      >
        {zoom === ZOOM_FIT ? t("linkedDocuments_fit") : `${percent}%`}
      </Button>
      <IslandButton
        label={t("linkedDocuments_zoomIn")}
        keys="+"
        disabled={zoom >= ZOOM_MAX}
        onClick={() => onZoom((value) => stepZoom(value, 1))}
      >
        <PlusIcon aria-hidden />
      </IslandButton>
    </div>
  );
}

function IslandButton({
  label,
  keys,
  disabled,
  onClick,
  children,
}: {
  label: string;
  keys: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={label}
          aria-keyshortcuts={keys}
          disabled={disabled}
          onClick={onClick}
          className="pointer-coarse:size-10"
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/** An icon-only tool: its name on hover and focus, and for assistive tech. */
function ToolButton({
  label,
  disabled,
  pressed,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  pressed?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={label}
          aria-pressed={pressed}
          disabled={disabled}
          onClick={onClick}
          className="shrink-0"
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/**
 * Where you are in a paged document, and the way to another page: a page back, the page
 * number (type one and press Enter to go there), a page on.
 */
function PageControl({
  page,
  count,
  name,
  onPage,
}: {
  page: number;
  count: number;
  name: string;
  onPage: (page: number) => void;
}) {
  const t = useTranslations();
  const [draft, setDraft] = React.useState<string | null>(null);
  const go = (value: string) => {
    const number = Number.parseInt(value, 10);
    setDraft(null);
    if (Number.isFinite(number)) onPage(Math.max(1, Math.min(count, number)));
  };
  return (
    <div
      role="group"
      aria-label={t("linkedDocuments_pagesOf", { name })}
      className="ms-1 flex shrink-0 items-center text-body-compact text-muted-foreground tabular-nums max-sm:hidden"
    >
      <ToolButton
        label={t("linkedDocuments_previousPage")}
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
      >
        <ChevronUpIcon aria-hidden />
      </ToolButton>
      <input
        type="text"
        inputMode="numeric"
        value={draft ?? String(page)}
        onChange={(event) => setDraft(event.target.value.replace(/\D/g, ""))}
        onFocus={(event) => event.currentTarget.select()}
        onBlur={() => (draft !== null ? go(draft) : undefined)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            go(draft ?? String(page));
            event.currentTarget.blur();
          } else if (event.key === "Escape" && draft !== null) {
            event.preventDefault();
            event.stopPropagation();
            setDraft(null);
          }
        }}
        aria-label={t("linkedDocuments_pageOf", { page, count })}
        className="h-8 w-10 rounded-md border border-input bg-background text-center text-body-compact text-foreground tabular-nums outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      />
      <span className="ms-1.5 whitespace-nowrap">{t("linkedDocuments_ofCount", { count })}</span>
      <ToolButton
        label={t("linkedDocuments_nextPage")}
        disabled={page >= count}
        onClick={() => onPage(page + 1)}
      >
        <ChevronDownIcon aria-hidden />
      </ToolButton>
    </div>
  );
}
