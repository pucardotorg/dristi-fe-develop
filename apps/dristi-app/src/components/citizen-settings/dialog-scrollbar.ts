/**
 * A thin thumb on a clear track for a Settings dialog's scrolling body: a desktop set to
 * always show scrollbars drew a grey gutter down the form (owner, 2026-11-25). It stays,
 * thin, because it is the only sign the form runs on below the footer. The standard
 * properties are for Chrome and Firefox; the pseudo-elements for Safari, which ignores
 * them. Set here rather than in `components/ui/dialog.tsx`, which is the design system's
 * and is never edited locally; a scrollbar for every dialog is a design-system request.
 */
export const DIALOG_THIN_SCROLLBAR =
  "[scrollbar-color:var(--border)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border [&::-webkit-scrollbar-track]:bg-transparent";
