import * as React from "react";
import type { SVGProps } from "react";

/**
 * The three ways one account can stand in a case, as one family of solid glyphs on a
 * 24 grid, sized for the profile switch's circles (field feedback row 164, owner
 * 2026-11-27). Same height and baseline, no strokes. The litigant and PoA share one
 * head and shoulders; the advocate is the bands. The gap between the two PoA figures
 * is a mask, so it reads on any fill behind it.
 */

export type ProfileKind = "advocate" | "litigant" | "poa";

const HEAD = { cx: 12, cy: 6.9, r: 4.4 };
const BUST = "M3 21.5C3 16.6 7 13 12 13S21 16.6 21 21.5Z";

/**
 * The advocate is the bands alone, the bar's own emblem: a bow whose wings flare up
 * and out, and two long tabs that splay to the hem with a gap between them. No
 * figure, so the bands are the whole mark and read at small sizes (owner,
 * 2026-11-27).
 */
const BANDS =
  "M12 4.9L5.6 2L4.7 8.7L9.1 6.8L4.8 22H9.9L12 5.9L14.1 22H19.2L14.9 6.8L19.3 8.7L18.4 2Z";

export function LitigantGlyph(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <circle {...HEAD} />
      <path d={BUST} />
    </svg>
  );
}

export function AdvocateGlyph(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path d={BANDS} />
    </svg>
  );
}

/* PoA holder: the holder stands behind, full strength; the person they act for stands
   in front, smaller and faded. Unequal on purpose, so it reads as one person standing
   for another, not as a group (owner picked "front faded", 2026-11-27). */
const HOLDER_HEAD = { cx: 15.2, cy: 6.4, r: 3.9 };
const HOLDER_BUST = "M7.6 21.5C7.6 16.9 11 13.6 15.2 13.6S22.8 16.9 22.8 21.5Z";
const PRINCIPAL_HEAD = { cx: 7.6, cy: 11.4, r: 3.2 };
const PRINCIPAL_BUST = "M1.4 21.5C1.4 18.2 4.2 15.6 7.6 15.6S13.8 18.2 13.8 21.5Z";

export function PoaGlyph(props: SVGProps<SVGSVGElement>) {
  const mask = React.useId();
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <mask id={mask}>
        <rect width="24" height="24" fill="white" />
        {/* A thin gap around the front figure, cut out of the holder. */}
        <g fill="black" stroke="black" strokeWidth="2.4" strokeLinejoin="round">
          <circle {...PRINCIPAL_HEAD} />
          <path d={PRINCIPAL_BUST} />
        </g>
      </mask>
      <g mask={`url(#${mask})`}>
        <circle {...HOLDER_HEAD} />
        <path d={HOLDER_BUST} />
      </g>
      <g opacity="0.55">
        <circle {...PRINCIPAL_HEAD} />
        <path d={PRINCIPAL_BUST} />
      </g>
    </svg>
  );
}

const GLYPHS: Record<ProfileKind, (props: SVGProps<SVGSVGElement>) => React.ReactElement> = {
  advocate: AdvocateGlyph,
  litigant: LitigantGlyph,
  poa: PoaGlyph,
};

export function ProfileGlyph({ kind, ...props }: { kind: ProfileKind } & SVGProps<SVGSVGElement>) {
  const Glyph = GLYPHS[kind];
  return <Glyph {...props} />;
}
