"use client";

import * as React from "react";

import { ProfileGlyph, type ProfileKind } from "@/components/advocate/profile-icons";
import { useMediaQuery } from "@/hooks/use-media-query";

/*
 * Measured off the owner's drawing (2026-11-27), in its own pixels; the picture
 * scales to fit. The profile being left is a ring, and the ring and its arrow are
 * ONE shape: the shaft leaves the ring through rounded shoulders, narrows a little,
 * and ends in a soft-cornered head. The profile being entered is a solid teal
 * circle. The arrow runs a little longer and slimmer than the drawing (owner).
 */
const RING_R = 63;
const RING_STROKE = 16.5;
const TARGET = { cx: 450.5, r: 52.5 };
/* Ring outline, shoulders (radius 10, tangent to the ring and the shaft), shaft
   (26 high each side at the ring, 20.5 at the head), head (33 each side, 41 long,
   corners rounded 4 at the back and 6 at the tip). */
const BODY =
  "M54.8 -31.1 A10 10 0 0 0 63.5 -26 L333 -20.5 L333 -24.6 Q333 -33 339.5 -27.8 " +
  "L368.2 -4.7 Q374 0 368.2 4.7 L339.5 27.8 Q333 33 333 24.6 L333 20.5 L63.5 26 " +
  "A10 10 0 0 0 54.8 31.1 A63 63 0 1 1 54.8 -31.1 Z";
/* Colour travelling, not a stripe: the shape rests in light teal, then a mid teal
   fills it from the ring to the tip behind a soft front edge, holds on arrival, and
   leaves the same way, out through the tip, so it only ever moves toward the new
   profile; it never fades or runs back, which read as progress undone (owner,
   2026-11-27). Close in tone to the base, so it reads as the arrow changing colour. */
const EDGE = 60; // soft edge, front and back
const SPAN = { from: -63, to: 374 }; // ring's left edge to the head's tip
const FILL_WIDTH = SPAN.to - SPAN.from + 2 * EDGE;
const FILL_X = {
  before: SPAN.from - FILL_WIDTH, // waiting behind the ring
  full: SPAN.from - EDGE, // the whole shape coloured
  after: SPAN.to, // gone past the tip
};
/* 0 to 0.5 the colour fills in, 0.5 to 0.65 it holds, 0.65 to 1 it leaves forward. */
const LOOP = { seconds: 3, keyTimes: "0;0.5;0.65;1", ease: "0.45 0 0.55 1;0 0 1 1;0.45 0 0.55 1" };

const VIEW = { x: -64, y: -64, width: 568, height: 128 };
/** Where each circle's centre sits across the picture, for the label under it. */
const pct = (x: number) => `${((x - VIEW.x) / VIEW.width) * 100}%`;
const GLYPH = 50;

/**
 * The profile now, a teal arrow that fills with colour toward the profile after
 * switching, and that profile. Works both ways: advocate to litigant, and back (field feedback
 * row 164).
 */
export function ProfileSwitchVisual({
  from,
  to,
  fromLabel,
  toLabel,
  label,
}: {
  from: ProfileKind;
  to: ProfileKind;
  fromLabel: string;
  toLabel: string;
  /** Read by screen readers in place of the picture, "Advocate profile to Litigant profile". */
  label: string;
}) {
  const id = React.useId();
  const fill = `${id}-fill`;
  const clip = `${id}-clip`;
  /* SMIL ignores the reduced-motion setting, so the fill is left out when it is on. */
  const still = useMediaQuery("(prefers-reduced-motion: reduce)");

  return (
    /* Side room for the labels, which run wider than the circles they sit under. */
    <div role="img" aria-label={label} className="flex justify-center px-8">
      <div className="relative w-full max-w-68 pb-6">
        <svg
          aria-hidden
          viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.width} ${VIEW.height}`}
          className="block h-auto w-full"
        >
          <defs>
            <linearGradient id={fill} x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="var(--brand-7)" stopOpacity="0" />
              <stop offset={EDGE / FILL_WIDTH} stopColor="var(--brand-7)" />
              <stop offset={1 - EDGE / FILL_WIDTH} stopColor="var(--brand-7)" />
              <stop offset="1" stopColor="var(--brand-7)" stopOpacity="0" />
            </linearGradient>
            <clipPath id={clip}>
              <path d={BODY} />
            </clipPath>
          </defs>

          <path d={BODY} fill="var(--brand-3)" />
          {still ? null : (
            <g clipPath={`url(#${clip})`}>
              <rect
                x={FILL_X.before}
                y={VIEW.y}
                width={FILL_WIDTH}
                height={VIEW.height}
                fill={`url(#${fill})`}
              >
                <animate
                  attributeName="x"
                  values={`${FILL_X.before};${FILL_X.full};${FILL_X.full};${FILL_X.after}`}
                  keyTimes={LOOP.keyTimes}
                  keySplines={LOOP.ease}
                  calcMode="spline"
                  dur={`${LOOP.seconds}s`}
                  repeatCount="indefinite"
                />
              </rect>
            </g>
          )}
          {/* A hairline round the whole shape, so it holds its form while it rests pale. */}
          <path
            d={BODY}
            fill="none"
            stroke="var(--brand-6)"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
          <circle
            cx="0"
            cy="0"
            r={RING_R - RING_STROKE}
            fill="var(--surface-sunken)"
            stroke="var(--brand-6)"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
          <ProfileGlyph
            kind={from}
            x={-GLYPH / 2}
            y={-GLYPH / 2}
            width={GLYPH}
            height={GLYPH}
            color="var(--primary)"
          />

          <circle cx={TARGET.cx} cy="0" r={TARGET.r} fill="var(--primary)" />
          <ProfileGlyph
            kind={to}
            x={TARGET.cx - GLYPH / 2}
            y={-GLYPH / 2}
            width={GLYPH}
            height={GLYPH}
            color="var(--primary-foreground)"
          />
        </svg>
        {[
          { x: 0, text: fromLabel },
          { x: TARGET.cx, text: toLabel },
        ].map((entry) => (
          <span
            key={entry.x}
            aria-hidden
            style={{ left: pct(entry.x) }}
            className="absolute bottom-0 w-max max-w-32 -translate-x-1/2 text-center text-body-compact leading-tight font-semibold text-muted-foreground"
          >
            {entry.text}
          </span>
        ))}
      </div>
    </div>
  );
}
