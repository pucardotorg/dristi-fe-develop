"use client";

import * as React from "react";

import { ProfileGlyph, type ProfileKind } from "@/components/advocate/profile-icons";
import { useMediaQuery } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";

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
/* Quiet movement, nothing more (owner, 2026-11-27): the shape rests in a soft teal
   and a deeper, fully soft glow drifts through it, out of the ring and on
   past the tip, always forward. Low contrast on purpose: a strong band read as a
   shine, and a fill that faded back read as progress undone. */
const GLOW = 200;
const SPAN = { from: -63, to: 374 }; // ring's left edge to the head's tip
const GLOW_X = { before: SPAN.from - GLOW, after: SPAN.to };
const GLOW_SECONDS = 2.4;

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
  fromNote,
  toLabel,
  toNote,
  label,
}: {
  from: ProfileKind;
  to: ProfileKind;
  fromLabel: string;
  /** A second line under the profile being left, for the role held there (the switch
   *  back): "(Joining as PoA holder)". */
  fromNote?: string;
  toLabel: string;
  /** A second line under the new profile, for the role kept across the switch:
   *  "(Joining as PoA holder)". */
  toNote?: string;
  /** Read by screen readers in place of the picture, "Advocate profile to Litigant profile". */
  label: string;
}) {
  const id = React.useId();
  const fill = `${id}-fill`;
  const clip = `${id}-clip`;
  /* SMIL ignores the reduced-motion setting, so the glow is left out when it is on. */
  const still = useMediaQuery("(prefers-reduced-motion: reduce)");

  return (
    /* Side room for the labels, which run wider than the circles they sit under. */
    <div role="img" aria-label={label} className="flex justify-center px-8">
      <div className="w-full max-w-68">
        <svg
          aria-hidden
          viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.width} ${VIEW.height}`}
          className="block h-auto w-full"
        >
          <defs>
            <linearGradient id={fill} x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="var(--brand-8)" stopOpacity="0" />
              <stop offset="0.5" stopColor="var(--brand-8)" stopOpacity="0.85" />
              <stop offset="1" stopColor="var(--brand-8)" stopOpacity="0" />
            </linearGradient>
            <clipPath id={clip}>
              <path d={BODY} />
            </clipPath>
          </defs>

          <path d={BODY} fill="var(--brand-5)" />
          {still ? null : (
            <g clipPath={`url(#${clip})`}>
              <rect
                x={GLOW_X.before}
                y={VIEW.y}
                width={GLOW}
                height={VIEW.height}
                fill={`url(#${fill})`}
              >
                <animate
                  attributeName="x"
                  values={`${GLOW_X.before};${GLOW_X.after}`}
                  keyTimes="0;1"
                  keySplines="0.4 0 0.6 1"
                  calcMode="spline"
                  dur={`${GLOW_SECONDS}s`}
                  repeatCount="indefinite"
                />
              </rect>
            </g>
          )}
          <circle cx="0" cy="0" r={RING_R - RING_STROKE} fill="var(--surface-sunken)" />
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
        <div className={cn("relative mt-1.5", toNote || fromNote ? "h-10" : "h-5")}>
          {[
            { x: 0, text: fromLabel, note: fromNote },
            { x: TARGET.cx, text: toLabel, note: toNote },
          ].map((entry) => (
            <span
              key={entry.x}
              aria-hidden
              style={{ left: pct(entry.x) }}
              className="absolute top-0 flex w-max max-w-36 -translate-x-1/2 flex-col items-center gap-1 text-center"
            >
              <span className="text-body-compact leading-tight font-semibold text-muted-foreground">
                {entry.text}
              </span>
              {entry.note ? (
                <span className="text-caption text-muted-foreground">{entry.note}</span>
              ) : null}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
