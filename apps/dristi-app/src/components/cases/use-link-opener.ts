"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * The link that opened a record named in the address (`?hearing=`, `?order=`),
 * so closing the record can hand focus back to it (ACCESSIBILITY 5). A dialog
 * returns focus only to its own trigger, and one opened from the address has
 * none, so focus fell to the page's start.
 *
 * Read in a layout effect when `id` arrives: the link still holds focus then,
 * before the dialog moves it inside.
 */
export function useLinkOpener(id: string | null) {
  const opener = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (id === null) return;
    const focused = document.activeElement;
    opener.current = focused instanceof HTMLElement && focused !== document.body ? focused : null;
  }, [id]);
  return opener;
}
