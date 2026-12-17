"use client";

import * as React from "react";

import { photoIsPdf, type RegistrationPhoto } from "@/lib/employee/approve-registrations";
import { renderPdfFirstPage } from "@/lib/filing/files";

/**
 * The picture to show for an uploaded ID card. Registration takes the card as a PDF as
 * well as a photo, and an `<img>` cannot show a PDF, so a PDF's first page is drawn as an
 * image. Kept per address, so the dialog's two views of one card fetch it once; a failure
 * is dropped, so opening the card again asks again.
 */
const renderedCards = new Map<string, Promise<string>>();

function cardImage(src: string): Promise<string> {
  const hit = renderedCards.get(src);
  if (hit) return hit;
  const rendered = (async () => {
    const response = await fetch(src, { credentials: "same-origin" });
    if (!response.ok) throw new Error("The ID card could not be loaded.");
    const page = await renderPdfFirstPage(await response.blob(), { cacheId: src });
    if (!page?.dataUrl) throw new Error("The ID card could not be read.");
    return page.dataUrl;
  })();
  renderedCards.set(src, rendered);
  rendered.catch(() => renderedCards.delete(src));
  return rendered;
}

export type IdCardImage =
  /** Still drawing a PDF's first page. */
  | { status: "loading" }
  /** What to put in the `<img>`: the card itself, or a picture of a PDF's first page. */
  | { status: "ready"; src: string }
  /** A PDF that could not be fetched or read. */
  | { status: "failed" };

export function useIdCardImage(photo: RegistrationPhoto): IdCardImage {
  const pdf = photoIsPdf(photo);
  const [drawn, setDrawn] = React.useState<{ src: string; image: IdCardImage } | null>(null);

  React.useEffect(() => {
    if (!pdf) return;
    let cancelled = false;
    cardImage(photo.src).then(
      (image) => {
        if (!cancelled) setDrawn({ src: photo.src, image: { status: "ready", src: image } });
      },
      () => {
        if (!cancelled) setDrawn({ src: photo.src, image: { status: "failed" } });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [pdf, photo.src]);

  if (!pdf) return { status: "ready", src: photo.src };
  return drawn?.src === photo.src ? drawn.image : { status: "loading" };
}
