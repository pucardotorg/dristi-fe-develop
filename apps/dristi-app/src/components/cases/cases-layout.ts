/**
 * When a list of cases is a table and when it is cards (owner, Sept 21).
 *
 * Cards: any screen under `md`, and a touch tablet held upright (iPad Air 820,
 * iPad Pro 1024), where eight columns cannot breathe. Table: `md` and up with a
 * mouse, or a touch tablet on its side. Two variants state that, because
 * Tailwind has no "or": `md:pointer-fine:` and `md:landscape:`.
 */

/** On the table, off the cards. */
export const TABLE_ONLY = "hidden md:pointer-fine:block md:landscape:block";

/** On the cards, off the table. */
export const CARDS_ONLY = "md:pointer-fine:hidden md:landscape:hidden";

/** The white frame the table sits in. The cards sit straight on the page. */
export const TABLE_FRAME =
  "md:pointer-fine:rounded-xl md:pointer-fine:border md:pointer-fine:border-hairline md:pointer-fine:bg-card md:pointer-fine:p-6 md:pointer-fine:shadow-raised " +
  "md:landscape:rounded-xl md:landscape:border md:landscape:border-hairline md:landscape:bg-card md:landscape:p-6 md:landscape:shadow-raised";

/** The same rule for JavaScript: true exactly where `TABLE_ONLY` shows. */
export const TABLE_QUERY = "(min-width: 768px) and ((pointer: fine) or (orientation: landscape))";

/*
 * The Cases list's own rule (owner, Nov 30). A touch tablet on its side gets the table
 * only when the list has room for it: the table needs about 949px, so on an iPad mini
 * in landscape (1024 or 1133 wide, the side menu open or not) it scrolled sideways. The
 * room is the list's own width, read as a container query on `CASES_LIST_CONTAINER`
 * (the tab panel holding the list; the peek moves only marked chrome, so this width
 * holds still when it opens). A mouse keeps the shared rule. The other case screens
 * keep the shared rule above.
 */

/** The element whose width decides: the Cases tabs and their panel. */
export const CASES_LIST_CONTAINER = "@container/caselist";

/** The room the table needs, in rem: its ~949px, plus the frame's padding and edge. */
export const CASES_TABLE_ROOM_REM = 63;

/** On the table, off the cards: a mouse from `md`, or a touch tablet on its side with room. */
export const CASES_TABLE_ONLY =
  "hidden md:pointer-fine:block @min-[63rem]/caselist:landscape:block";

/** On the cards, off the table. */
export const CASES_CARDS_ONLY = "md:pointer-fine:hidden @min-[63rem]/caselist:landscape:hidden";

/** The white frame the table sits in, under the same rule. */
export const CASES_TABLE_FRAME =
  "md:pointer-fine:rounded-xl md:pointer-fine:border md:pointer-fine:border-hairline md:pointer-fine:bg-card md:pointer-fine:p-6 md:pointer-fine:shadow-raised " +
  "@min-[63rem]/caselist:landscape:rounded-xl @min-[63rem]/caselist:landscape:border @min-[63rem]/caselist:landscape:border-hairline @min-[63rem]/caselist:landscape:bg-card @min-[63rem]/caselist:landscape:p-6 @min-[63rem]/caselist:landscape:shadow-raised";

/** A mouse from `md`: the table whatever the room (half of the rule, for JavaScript). */
export const CASES_FINE_TABLE_QUERY = "(min-width: 768px) and (pointer: fine)";

/** A screen on its side from `md`: the table if the list has room (the other half). */
export const CASES_LANDSCAPE_QUERY = "(min-width: 768px) and (orientation: landscape)";
