import * as React from "react";
import type { SVGProps } from "react";

/**
 * The three ways one account can stand in a case, as one family of solid glyphs on a
 * 24 grid, sized for the profile switch's circles (field feedback row 164, owner
 * 2026-11-27). Same head, same shoulders, same baseline, no strokes. Cut-outs (the
 * advocate's bands, the gap between the two PoA figures) are masks, so each glyph
 * reads on any fill behind it.
 */

export type ProfileKind = "advocate" | "litigant" | "poa";

const HEAD = { cx: 12, cy: 6.9, r: 4.4 };
const BUST = "M3 21.5C3 16.6 7 13 12 13S21 16.6 21 21.5Z";

/**
 * Advocate's bands, cut out of the shoulders: a bow at the collar, then two tabs
 * that splay to the hem, split by a notch, as on the bar's emblem.
 */
const BANDS =
  "M12 14.9L8.7 14.3V18.2L10.9 17.3L9.7 21.6H11.4L12 19.4L12.6 21.6H14.3L13.1 17.3L15.3 18.2V14.3Z";

export function LitigantGlyph(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <circle {...HEAD} />
      <path d={BUST} />
    </svg>
  );
}

export function AdvocateGlyph(props: SVGProps<SVGSVGElement>) {
  const mask = React.useId();
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <mask id={mask}>
        <rect width="24" height="24" fill="white" />
        <path d={BANDS} fill="black" />
      </mask>
      <circle {...HEAD} />
      <path d={BUST} mask={`url(#${mask})`} />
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
