"use client";

import * as React from "react";

import { ProfileGlyph, type ProfileKind } from "@/components/advocate/profile-icons";

import "./profile-switch.css";

/*
 * Measured off the owner's drawing (2026-11-27), in its own pixels; the picture
 * scales to fit. The profile being left is a ring, and the ring and its arrow are
 * ONE shape: the shaft leaves the ring through rounded shoulders, narrows a little,
 * and ends in a soft-cornered head. One gradient runs the whole shape, grey through
 * the ring and turning green into the head. The profile being entered is a solid
 * green circle. The arrow runs a little longer than the drawing (owner).
 */
const RING_R = 63;
const RING_STROKE = 16.5;
const TARGET = { cx: 452.5, r: 52.5 };
/* Ring outline, shoulders (radius 10, tangent to the ring and the shaft), shaft
   (29.5 high each side at the ring, 23.5 at the head), head (36 each side, 43 long,
   corners rounded 4 at the back and 6 at the tip). */
const BODY =
  "M53 -34.1 A10 10 0 0 0 61.4 -29.5 L333 -23.5 L333 -27.4 Q333 -36 339.6 -30.5 " +
  "L370.5 -4.6 Q376 0 370.5 4.6 L339.6 30.5 Q333 36 333 27.4 L333 23.5 L61.4 29.5 " +
  "A10 10 0 0 0 53 34.1 A63 63 0 1 1 53 -34.1 Z";

const VIEW = { x: -64, y: -64, width: 570, height: 128 };
/** Where each circle's centre sits across the picture, for the label under it. */
const pct = (x: number) => `${((x - VIEW.x) / VIEW.width) * 100}%`;
const GLYPH = 60;

/**
 * The profile now, an arrow that flows toward the profile after switching, and that
 * profile. Works both ways: advocate to litigant, and back (field feedback row 164).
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
  const fade = `${id}-fade`;
  const sheen = `${id}-sheen`;
  const clip = `${id}-clip`;

  return (
    /* Side room for the labels, which run wider than the circles they sit under. */
    <div role="img" aria-label={label} className="flex justify-center px-8">
      <div className="relative w-full max-w-68 pb-8">
        <svg
          aria-hidden
          viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.width} ${VIEW.height}`}
          className="block h-auto w-full"
        >
          <defs>
            <linearGradient id={fade} gradientUnits="userSpaceOnUse" x1="85" x2="372" y1="0" y2="0">
              <stop offset="0" stopColor="var(--neutral-7)" />
              <stop offset="1" stopColor="var(--success-10)" />
            </linearGradient>
            {/* Green that travels out of the ring, along the arrow, to the new profile. */}
            <linearGradient id={sheen} x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="var(--success-8)" stopOpacity="0" />
              <stop offset="0.7" stopColor="var(--success-8)" stopOpacity="0.95" />
              <stop offset="1" stopColor="var(--success-8)" stopOpacity="0" />
            </linearGradient>
            <clipPath id={clip}>
              <path d={BODY} />
            </clipPath>
          </defs>

          <path d={BODY} fill={`url(#${fade})`} />
          <g clipPath={`url(#${clip})`}>
            <rect
              className="profile-switch-sheen"
              x="-150"
              y="-64"
              width="110"
              height="128"
              fill={`url(#${sheen})`}
            />
          </g>
          <circle cx="0" cy="0" r={RING_R - RING_STROKE} fill="var(--surface-sunken)" />
          <ProfileGlyph
            kind={from}
            x={-GLYPH / 2}
            y={-GLYPH / 2}
            width={GLYPH}
            height={GLYPH}
            color="var(--neutral-9)"
          />

          {/* The new profile answers as the green arrives. */}
          <circle
            className="profile-switch-halo"
            cx={TARGET.cx}
            cy="0"
            r={TARGET.r}
            fill="var(--success-10)"
          />
          <circle cx={TARGET.cx} cy="0" r={TARGET.r} fill="var(--success-10)" />
          <ProfileGlyph
            kind={to}
            x={TARGET.cx - GLYPH / 2}
            y={-GLYPH / 2}
            width={GLYPH}
            height={GLYPH}
            color="var(--success-foreground)"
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
