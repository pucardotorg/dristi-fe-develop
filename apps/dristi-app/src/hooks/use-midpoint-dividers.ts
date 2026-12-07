"use client";

import { useLayoutEffect, useRef } from "react";

/** The CSS variable each item after the first gets: its divider's x, in px. */
export const MIDPOINT_DIVIDER_VAR = "--divider-x";

/** A box that is itself content: inline-level, or painted (a badge's fill). */
function isContentBox(style: CSSStyleDeclaration): boolean {
  const filled =
    style.backgroundColor !== "rgba(0, 0, 0, 0)" && style.backgroundColor !== "transparent";
  const bordered =
    Number.parseFloat(style.borderLeftWidth) > 0 || Number.parseFloat(style.borderRightWidth) > 0;
  return style.display.startsWith("inline") || filled || bordered;
}

/**
 * Where an item's content starts and ends on screen: its text and its
 * content boxes (badges, link buttons), not the layout boxes around them,
 * which stretch to the column and would say the content fills it.
 */
function contentEdges(item: HTMLElement): { left: number; right: number } | null {
  let left = Infinity;
  let right = -Infinity;
  const take = (rect: DOMRect) => {
    if (rect.width === 0) return;
    left = Math.min(left, rect.left);
    right = Math.max(right, rect.right);
  };
  const range = document.createRange();
  const walker = document.createTreeWalker(item, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node instanceof Text) {
      if (!node.data.trim()) continue;
      range.selectNodeContents(node);
      take(range.getBoundingClientRect());
    } else if (node instanceof HTMLElement && isContentBox(getComputedStyle(node))) {
      take(node.getBoundingClientRect());
    }
  }
  return left < right ? { left, right } : null;
}

/**
 * For a row of left-aligned items in equal columns: puts each divider halfway
 * between the end of the item before and the start of its own item, so the
 * line reads as the middle of the space between them rather than hugging the
 * item after it. Publishes the x on each item after the first as
 * `MIDPOINT_DIVIDER_VAR`, relative to that item's left edge; the item draws the
 * line. Only while the list is a grid (the desk layout); otherwise, and until
 * measured, the variable is unset and the item's fallback applies.
 */
export function useMidpointDividers<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  useLayoutEffect(() => {
    const list = ref.current;
    if (!list) return;
    const items = () =>
      Array.from(list.children).filter(
        (child): child is HTMLElement => child instanceof HTMLElement,
      );
    const place = () => {
      const row = getComputedStyle(list).display === "grid";
      let before: { left: number; right: number } | null = null;
      for (const item of items()) {
        const own = row ? contentEdges(item) : null;
        if (before && own) {
          const x = (before.right + own.left) / 2 - item.getBoundingClientRect().left;
          item.style.setProperty(MIDPOINT_DIVIDER_VAR, `${Math.round(x)}px`);
        } else {
          item.style.removeProperty(MIDPOINT_DIVIDER_VAR);
        }
        before = own;
      }
    };
    place();
    /* Text measured before the web font lands is the fallback's width. */
    void document.fonts.ready.then(place);
    const observer = new ResizeObserver(place);
    observer.observe(list);
    for (const item of items()) observer.observe(item);
    return () => {
      observer.disconnect();
      for (const item of items()) item.style.removeProperty(MIDPOINT_DIVIDER_VAR);
    };
  }, []);
  return ref;
}
