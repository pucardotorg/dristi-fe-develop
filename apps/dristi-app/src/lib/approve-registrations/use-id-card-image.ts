"use client";

import * as React from "react";

import { photoIsPdf, type RegistrationPhoto } from "@/lib/employee/approve-registrations";
import { renderPdfFirstPage } from "@/lib/filing/files";

/**
 * The pictures to show for an uploaded ID card. Registration takes the card as a PDF as
 * well as a photo, and an `<img>` cannot show a PDF, so each page of a PDF is drawn as an
 * image: a card is often its front on page 1 and its back on page 2.
 *
 * Drawn at the size the dialog shows a card at most, and kept only for the last few cards,
 * so an officer going through many registrations in one sitting does not hold every one.
 * The dialog's two views of one card share the drawing. A failure is dropped, so opening
 * the card again asks again.
 */

/** The longest edge a card page is drawn at: the dialog never shows one bigger. */
const PAGE_EDGE = 1000;
/** Pages drawn from one PDF. A card is one or two; Download still gives every page. */
const MAX_PAGES = 4;
/** Cards kept drawn, most recently opened last. */
const KEEP_CARDS = 4;

const drawnCards = new Map<string, Promise<string[]>>();

async function drawPages(src: string): Promise<string[]> {
  const response = await fetch(src, { credentials: "same-origin" });
  if (!response.ok) throw new Error("The ID card could not be loaded.");
  const blob = await response.blob();
  /* No `cacheId`: `renderPdfFirstPage` would keep its own copy of every page for the
     session, beside the few kept here. */
  const first = await renderPdfFirstPage(blob, { maxEdge: PAGE_EDGE });
  if (!first?.dataUrl) throw new Error("The ID card could not be read.");
  const pages = [first.dataUrl];
  const count = Math.min(first.pageCount ?? 1, MAX_PAGES);
  for (let page = 2; page <= count; page += 1) {
    const next = await renderPdfFirstPage(blob, { maxEdge: PAGE_EDGE, page });
    if (next?.dataUrl) pages.push(next.dataUrl);
  }
  return pages;
}

function cardPages(src: string): Promise<string[]> {
  const kept = drawnCards.get(src);
  if (kept) {
    // Opened again: it moves to the end, so it is the last to be let go.
    drawnCards.delete(src);
    drawnCards.set(src, kept);
    return kept;
  }
  const drawn = drawPages(src);
  drawnCards.set(src, drawn);
  drawn.catch(() => drawnCards.delete(src));
  while (drawnCards.size > KEEP_CARDS) {
    const oldest = drawnCards.keys().next().value;
    if (oldest === undefined) break;
    drawnCards.delete(oldest);
  }
  return drawn;
}

export type IdCardImage =
  /** Still drawing a PDF's pages. */
  | { status: "loading" }
  /** What to put in each `<img>`: the card itself, or a picture of each page of a PDF. */
  | { status: "ready"; pages: string[] }
  /** A PDF that could not be fetched or read. */
  | { status: "failed" };

export function useIdCardImage(photo: RegistrationPhoto): IdCardImage {
  const pdf = photoIsPdf(photo);
  const [drawn, setDrawn] = React.useState<{ src: string; image: IdCardImage } | null>(null);

  React.useEffect(() => {
    if (!pdf) return;
    let cancelled = false;
    cardPages(photo.src).then(
      (pages) => {
        if (!cancelled) setDrawn({ src: photo.src, image: { status: "ready", pages } });
      },
      () => {
        if (!cancelled) setDrawn({ src: photo.src, image: { status: "failed" } });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [pdf, photo.src]);

  if (!pdf) return { status: "ready", pages: [photo.src] };
  return drawn?.src === photo.src ? drawn.image : { status: "loading" };
}
