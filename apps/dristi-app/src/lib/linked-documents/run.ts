/**
 * A main document and the documents linked to it, read as one run: the main first, then
 * each linked document in case-file order (CFL-03). This file decides what the linked
 * document viewer shows beside the paper — the Contents list, the position map and the
 * step from one document to the next — so the component only renders and wires events.
 *
 * Design: Linked documents round 3c, option B (owner, 24 Nov 2026). Orientation (where am
 * I, how much is left) is ambient: the position map. Navigation (take me to X) is on
 * demand: Contents.
 */

/** One document in the run, as the index knows it. Content is the component's business. */
export type RunEntry = {
  id: string;
  /** The case-file number ("5.3.6"), where the document has one. */
  number?: string;
  /** Its full name, as the case file names it. */
  name: string;
  /**
   * The kind it is listed under ("Documents attached", "Objection", "Orders"). The main
   * has none: the main is never a kind.
   */
  group?: string;
  /** Not on file yet (or not available here): listed, but nothing to read. */
  missing?: boolean;
};

export type ContentsGroup = { name: string; items: RunEntry[] };

/** The linked documents under their kinds, in the order the run first meets each kind. */
export function groupsOf(run: RunEntry[]): ContentsGroup[] {
  const groups: ContentsGroup[] = [];
  for (const entry of run.slice(1)) {
    const name = entry.group ?? "";
    let group = groups.find((item) => item.name === name);
    if (!group) {
      group = { name, items: [] };
      groups.push(group);
    }
    group.items.push(entry);
  }
  return groups;
}

/** Contents shows Find once there are more linked documents than fit without it. */
export const FIND_AFTER = 12;

export function needsFind(run: RunEntry[]): boolean {
  return run.length - 1 > FIND_AFTER;
}

/** Whether a document matches what was typed in Find: its number or its name. */
export function matchesFind(entry: RunEntry, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return `${entry.number ?? ""} ${entry.name}`.replace(/ /g, " ").toLowerCase().includes(q);
}

/** Contents after Find: kinds with no match drop out. */
export function filterGroups(groups: ContentsGroup[], query: string): ContentsGroup[] {
  return groups
    .map((group) => ({ ...group, items: group.items.filter((item) => matchesFind(item, query)) }))
    .filter((group) => group.items.length > 0);
}

export type StepKey = "next" | "previous" | "first" | "last" | "pageDown" | "pageUp";

/** How far PageUp and PageDown move on the position map. */
export const PAGE_STEP = 10;

/** The document a step lands on from `currentId`; the same id where the run ends. */
export function stepFrom(run: RunEntry[], currentId: string, key: StepKey): string {
  if (run.length === 0) return currentId;
  const at = Math.max(
    0,
    run.findIndex((entry) => entry.id === currentId),
  );
  const last = run.length - 1;
  const to = {
    next: Math.min(last, at + 1),
    previous: Math.max(0, at - 1),
    first: 0,
    last,
    pageDown: Math.min(last, at + PAGE_STEP),
    pageUp: Math.max(0, at - PAGE_STEP),
  }[key];
  return run[to].id;
}

/* ------------------------------------------------------------------------------------ */
/* Position map                                                                          */
/* ------------------------------------------------------------------------------------ */

export type Segment = { id: string; top: number; height: number };

/** The map's only grouping: 2px between documents, 6px where the kind changes. */
export const GAP = 2;
export const KIND_GAP = 6;
/** No segment is shorter than this, however short its document. */
export const MIN_SEGMENT = 4;

/**
 * Shares `available` out in proportion to `weights`, never giving one less than `min`.
 * A share under the floor is pinned to it and the rest is shared again among the others.
 */
export function allocate(weights: number[], available: number, min: number): number[] {
  const fixed = new Set<number>();
  let heights: number[] = weights.map(() => min);
  for (let round = 0; round <= weights.length; round += 1) {
    const free = Math.max(0, available - fixed.size * min);
    const total = weights.reduce((sum, weight, i) => sum + (fixed.has(i) ? 0 : weight), 0);
    heights = weights.map((weight, i) =>
      fixed.has(i) || total <= 0 ? min : (weight / total) * free,
    );
    let changed = false;
    heights.forEach((height, i) => {
      if (height < min && !fixed.has(i)) {
        fixed.add(i);
        changed = true;
      }
    });
    if (!changed) break;
  }
  return heights;
}

/**
 * Lays the run out down a track `height` px tall. Each document's segment is proportional
 * to its length (`weights`, its rendered height or its pages), with a gap before each one
 * and a wider gap where the kind changes. Positions are whole pixels.
 */
export function layoutSegments(run: RunEntry[], weights: number[], height: number): Segment[] {
  const gaps: number[] = run.map((entry, i) =>
    i === 0 ? 0 : i === 1 || entry.group !== run[i - 1].group ? KIND_GAP : GAP,
  );
  const gapTotal = gaps.reduce((sum, gap) => sum + gap, 0);
  const shares = allocate(
    run.map((_, i) => Math.max(0.01, weights[i] ?? 1)),
    Math.max(run.length * MIN_SEGMENT, height - gapTotal),
    MIN_SEGMENT,
  );
  const segments: Segment[] = [];
  let y = 0;
  run.forEach((entry, i) => {
    y += gaps[i];
    const top = Math.round(y);
    const bottom = Math.round(y + shares[i]);
    segments.push({ id: entry.id, top, height: Math.max(MIN_SEGMENT, bottom - top) });
    y += shares[i];
  });
  return segments;
}

/** The segment nearest a point on the track (a click between two lands on the closer). */
export function segmentAt(segments: Segment[], y: number): Segment | null {
  let best: Segment | null = null;
  let bestDistance = Infinity;
  for (const segment of segments) {
    const distance =
      y < segment.top
        ? segment.top - y
        : y > segment.top + segment.height
          ? y - segment.top - segment.height
          : 0;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = segment;
    }
  }
  return best;
}

/** A section of the scroll: where a document starts in the well and how tall it is. */
export type SectionBox = { id: string; top: number; height: number };

/**
 * Maps a scroll position (px from the top of the run) to a point on the track: the same
 * fraction of the way through the document there, in that document's segment.
 */
export function trackPointAt(sections: SectionBox[], segments: Segment[], y: number): number {
  for (let i = 0; i < sections.length; i += 1) {
    const section = sections[i];
    if (y < section.top + section.height || i === sections.length - 1) {
      const segment = segments.find((item) => item.id === section.id);
      if (!segment) return 0;
      const through = section.height > 0 ? (y - section.top) / section.height : 0;
      return segment.top + Math.max(0, Math.min(1, through)) * segment.height;
    }
  }
  return 0;
}

/** The document whose section holds the top edge of the well. Sections abut. */
export function currentAt(sections: SectionBox[], scrollTop: number): string | null {
  if (sections.length === 0) return null;
  const edge = scrollTop + 1;
  const hit = sections.find(
    (section) => section.top <= edge && section.top + section.height > edge,
  );
  return (hit ?? (edge < sections[0].top ? sections[0] : sections[sections.length - 1])).id;
}

/* ------------------------------------------------------------------------------------ */
/* Zoom                                                                                  */
/* ------------------------------------------------------------------------------------ */

/**
 * Zoom applies to the whole run, not one document: reading on from an order into the
 * next at a different size would be a jolt. 1 is Fit: each paper at the reading width.
 */
export const ZOOM_FIT = 1;
export const ZOOM_MIN = 0.5;
/** The same range as the product's PDF viewer, so zoom means the same in both. */
export const ZOOM_MAX = 3;
export const ZOOM_STEP = 0.25;

export function clampZoom(zoom: number): number {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom));
}

/** One step out (-1) or in (+1), landing on the step ladder from a pinched value. */
export function stepZoom(zoom: number, direction: -1 | 1): number {
  const snapped =
    direction > 0
      ? Math.floor(zoom / ZOOM_STEP + 1e-6) * ZOOM_STEP
      : Math.ceil(zoom / ZOOM_STEP - 1e-6) * ZOOM_STEP;
  return clampZoom(snapped + direction * ZOOM_STEP);
}

/**
 * A pinch or a trackpad zoom, from where it was to where the fingers put it: clamped,
 * and caught at Fit only on the way back to it. Catching it on the way out held a slow
 * pinch at Fit, each small step pulled back (the DS DocumentViewer's finding).
 */
export function settleZoom(from: number, to: number): number {
  const zoom = clampZoom(to);
  const homing = (from > ZOOM_FIT && zoom < from) || (from < ZOOM_FIT && zoom > from);
  return homing && Math.abs(zoom - ZOOM_FIT) < 0.04 ? ZOOM_FIT : zoom;
}

/**
 * How far one wheel event with ctrl or cmd zooms. A trackpad pinch sends many small
 * deltas, a mouse wheel notch one big one: capped, so a notch is a step and not a leap.
 */
export function wheelZoomFactor(deltaY: number): number {
  return Math.min(1.25, Math.max(0.8, Math.exp(-deltaY / 120)));
}
