import * as React from "react";
import type { SVGProps } from "react";

/**
 * The three ways one account can stand in a case, as solid glyphs on a 24 grid so
 * they sit inside the profile switch's circles (field feedback row 164, owner
 * 2026-11-27). Filled, not stroked: the switch picture is drawn in solid shapes.
 * Cut-outs (the advocate's bands, the gap between the two PoA figures) are masks,
 * so the glyph reads on any fill behind it.
 */

export type ProfileKind = "advocate" | "litigant" | "poa";

/** Head and shoulders, the litigant's glyph and the base of the other two. */
const HEAD = { cx: 12, cy: 7.25, r: 4.25 };
const BUST = "M3.5 21.25C3.5 16.7 7.3 13.25 12 13.25S20.5 16.7 20.5 21.25V21.5H3.5Z";

/**
 * Advocate's bands at the collar: a small bow, then two tabs that splay a little,
 * as on the bar's own emblem.
 */
const BANDS =
  "M12 14.9L9.35 13.85V16.15L11.1 15.5L10.35 20.25H11.8L12 15.55L12.2 20.25H13.65L12.9 15.5L14.65 16.15V13.85Z";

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

/* PoA holder: the holder stands behind, solid and full size; the person they act for
   stands in front, smaller and drawn in outline. Unequal on purpose, so it reads as
   one person standing for another, not as a group. */
const HOLDER_HEAD = { cx: 15, cy: 6.5, r: 3.75 };
const HOLDER_BUST = "M8 20.5C8 16.4 11.1 13.4 15 13.4S22 16.4 22 20.5V21H8Z";
const PRINCIPAL_HEAD = { cx: 7.75, cy: 11.25, r: 2.9 };
const PRINCIPAL_BUST = "M2.6 21C2.6 18 4.9 15.85 7.75 15.85S12.9 18 12.9 21Z";

export function PoaGlyph(props: SVGProps<SVGSVGElement>) {
  const mask = React.useId();
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <mask id={mask}>
        <rect width="24" height="24" fill="white" />
        {/* A clear gap around the front figure, cut out of the holder. */}
        <g fill="black" stroke="black" strokeWidth="4" strokeLinejoin="round">
          <circle {...PRINCIPAL_HEAD} />
          <path d={PRINCIPAL_BUST} />
        </g>
      </mask>
      <g mask={`url(#${mask})`}>
        <circle {...HOLDER_HEAD} />
        <path d={HOLDER_BUST} />
      </g>
      <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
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
