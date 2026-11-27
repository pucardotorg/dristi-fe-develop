"use client";

import * as React from "react";

import { ProfileGlyph, type ProfileKind } from "@/components/advocate/profile-icons";

import "./profile-switch.css";

/*
 * Geometry, in px at full size (the picture scales down on narrow screens). The
 * profile being left is a grey ring; its arrow grows out of the ring with rounded
 * shoulders, narrows a little as it goes, and turns from grey to green before a
 * green head. The profile being entered is a solid green circle (owner's drawing,
 * 2026-11-27).
 */
const RING = { cx: 30, r: 26.5, stroke: 7 }; // outer edge at 30
const TARGET = { cx: 197, r: 25 };
const SHAFT_END = 141;
const HEAD_TIP = 160.5;
/* Shaft: 14 high each side where it leaves the ring, 10.5 by the head. The
   shoulders are quadratic curves tangent to the ring's outer edge. */
const SHAFT = [
  "M22.4 -20",
  "Q27.8 -14 40 -13.6",
  `L${SHAFT_END} -10.5`,
  `L${SHAFT_END} 10.5`,
  "L40 13.6",
  "Q27.8 14 22.4 20",
  "Z",
].join(" ");
/* The head, its corners softened by a round-joined stroke of the same green. */
const HEAD = `M${SHAFT_END + 1} -15.5 L${HEAD_TIP - 1.5} 0 L${SHAFT_END + 1} 15.5 Z`;

const VIEW = { x: -2, y: -32, width: 226, height: 64 };
/** Where each circle's centre sits across the picture, for the labels under them. */
const pct = (x: number) => `${((x - VIEW.x) / VIEW.width) * 100}%`;

/**
 * The profile now, an arrow that flows toward the profile after switching, and that
 * profile. Used both ways: advocate to litigant, and back (field feedback row 164).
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
  const glyph = 28;

  return (
    <div role="img" aria-label={label} className="relative mx-auto w-full max-w-56 pb-9">
      <svg
        aria-hidden
        viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.width} ${VIEW.height}`}
        className="profile-switch block h-auto w-full overflow-visible"
      >
        <defs>
          <linearGradient
            id={fade}
            gradientUnits="userSpaceOnUse"
            x1="38"
            x2={SHAFT_END}
            y1="0"
            y2="0"
          >
            <stop offset="0" stopColor="var(--neutral-6)" />
            <stop offset="1" stopColor="var(--success-10)" />
          </linearGradient>
          {/* A lighter green that travels the arrow toward the new profile. */}
          <linearGradient id={sheen} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="var(--success-7)" stopOpacity="0" />
            <stop offset="0.6" stopColor="var(--success-7)" stopOpacity="0.9" />
            <stop offset="1" stopColor="var(--success-7)" stopOpacity="0" />
          </linearGradient>
          <clipPath id={clip}>
            <path d={SHAFT} />
            <path d={HEAD} stroke="black" strokeWidth="3" strokeLinejoin="round" />
          </clipPath>
        </defs>

        <path d={SHAFT} fill={`url(#${fade})`} />
        <path
          d={HEAD}
          fill="var(--success-10)"
          stroke="var(--success-10)"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <g clipPath={`url(#${clip})`}>
          <rect
            className="profile-switch-sheen"
            x="-40"
            y="-20"
            width="48"
            height="40"
            fill={`url(#${sheen})`}
          />
        </g>

        <circle
          cx={RING.cx}
          cy="0"
          r={RING.r}
          fill="var(--surface-sunken)"
          stroke="var(--neutral-6)"
          strokeWidth={RING.stroke}
        />
        <ProfileGlyph
          kind={from}
          x={RING.cx - glyph / 2}
          y={-glyph / 2}
          width={glyph}
          height={glyph}
          color="var(--neutral-9)"
        />

        {/* The new profile answers when the green reaches it. */}
        <circle
          className="profile-switch-halo"
          cx={TARGET.cx}
          cy="0"
          r={TARGET.r}
          fill="none"
          stroke="var(--success-10)"
          strokeWidth="2"
        />
        <circle cx={TARGET.cx} cy="0" r={TARGET.r} fill="var(--success-10)" />
        <ProfileGlyph
          kind={to}
          x={TARGET.cx - glyph / 2}
          y={-glyph / 2}
          width={glyph}
          height={glyph}
          color="var(--success-foreground)"
        />
      </svg>
      {[
        { x: RING.cx, text: fromLabel },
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
  );
}
