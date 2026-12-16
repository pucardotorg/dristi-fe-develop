"use client";

import * as React from "react";

/**
 * An element's content width in px, kept current as it resizes, plus the root font
 * size so a caller can compare in rem (which follows text zoom, `ACCESSIBILITY.md`
 * §10). `null` until the element is mounted and measured.
 *
 * A callback ref, so it measures whichever element the caller hands it, including one
 * that mounts late.
 */
export function useElementWidth<T extends HTMLElement>(): [
  React.RefCallback<T>,
  { width: number; rem: number } | null,
] {
  const [size, setSize] = React.useState<{ width: number; rem: number } | null>(null);
  const observer = React.useRef<ResizeObserver | null>(null);

  const ref = React.useCallback((element: T | null) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!element) return;
    const measure = (width: number) => {
      const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      setSize((current) =>
        current && current.width === width && current.rem === rem ? current : { width, rem },
      );
    };
    measure(element.getBoundingClientRect().width);
    observer.current = new ResizeObserver(([entry]) => measure(entry.contentRect.width));
    observer.current.observe(element);
  }, []);

  return [ref, size];
}
