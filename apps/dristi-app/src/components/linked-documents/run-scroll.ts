"use client";

import * as React from "react";

/**
 * The linked document viewer's one scroll, for papers inside it that draw lazily: a PDF's
 * pages draw as they near this scroll's view, not the window's.
 */
export const RunScrollContext = React.createContext<React.RefObject<HTMLDivElement | null> | null>(
  null,
);
