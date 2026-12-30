/**
 * Where the rows of a list stand while one of them is dragged up or down. Rows can differ
 * in height, so everything is worked out from where each stood when the drag began.
 */

/** A row as it stood when the drag began, in pixels. */
export type RowBox = { top: number; height: number };

/** The list with one entry taken to another place. */
export function movedTo<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/**
 * The place a row takes after being pulled `delta` pixels, and how far it may be drawn
 * from where it stood: it stays inside the list. It passes another row once its leading
 * edge is over that row's middle.
 */
export function placeUnder(
  rows: readonly RowBox[],
  from: number,
  delta: number,
): { to: number; by: number } {
  const row = rows[from];
  const end = rows[rows.length - 1];
  if (!row) return { to: from, by: 0 };
  const by = Math.min(
    Math.max(delta, rows[0].top - row.top),
    end.top + end.height - (row.top + row.height),
  );
  const middle = (entry: RowBox) => entry.top + entry.height / 2;
  let to = from;
  while (to < rows.length - 1 && row.top + row.height + by > middle(rows[to + 1])) to += 1;
  while (to > 0 && to <= from && row.top + by < middle(rows[to - 1])) to -= 1;
  return { to, by };
}

/** How far the dragged row's new place is from its old one. */
export function settledOffset(rows: readonly RowBox[], from: number, to: number): number {
  const passed = to > from ? rows.slice(from + 1, to + 1) : rows.slice(to, from);
  const height = passed.reduce((sum, row) => sum + row.height, 0);
  return to > from ? height : 0 - height;
}

/** How far each row is drawn from its place: the dragged one, and those making room for it. */
export function offsetWhileDragging(
  drag: { from: number; to: number; by: number; rows: readonly RowBox[] },
  index: number,
): number {
  const { from, to, by, rows } = drag;
  if (index === from) return by;
  const height = rows[from]?.height ?? 0;
  if (index > from && index <= to) return -height;
  if (index < from && index >= to) return height;
  return 0;
}
