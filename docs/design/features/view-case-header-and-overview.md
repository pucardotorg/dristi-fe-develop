# View Case: header, Overview and linked records

Updated: 2026-12-07
Status: implemented on `feature/view-case-meeting-fixes`; checked in the sandbox at
375, 744, 1024 and 1440px, light and dark; not yet reviewed by engineering

## Current outcome

Changes to the case page (`/cases/<id>`) from the owner and lead designer's meeting on
30 Nov 2026 and the owner's reviews on 2 and 7 Dec.

- **Header.** Title, case number and actions only. It scrolls away; the section tabs
  pin under the top bar on the desk layout, with 16px headroom, and lift once content
  passes beneath them. Switching tabs while pinned keeps them pinned and opens the new
  section at its top (`case-section-tabs.tsx`, `hooks/use-stuck.ts`).
- **Header actions.** Share access is a full button. On upright tablets Download keeps
  its word at its own width. On the desk Make filings is as wide as its menu, in any
  language (`case-header-actions.tsx`).
- **Case details** (stage, advocates, disposal) moved from the header to the top of
  Overview. On phones and iPad mini upright: rows in one card. Wider: one card per fact
  in equal columns (`case-overview.tsx`).
- **Linked records open in place.** "View order" opens the order over the tab the link
  is on (`?order=`); inside an application or hearing it swaps into the same window
  with "Back to the application/hearing". A hearing opened from a link shows alone and
  closes straight back to the page. Focus returns to the link that opened it.
- **Case File** index draws branch lines at every level (`chrome/tree-branch.tsx`,
  shared with Home's hearing timeline).
- **Case History** filter reads as a filter: "Show · All event types", top right of
  the card, menu as wide as the button, "Show all event types" ticked under the
  divider (`case-timeline.tsx`, `register-controls.tsx`).

## Decisions

| Date       | Decision and reason                                                                                                                     | Source                                         | Status                            |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- | --------------------------------- |
| 2026-12-02 | Case details leave the header for their own card on Overview. Reason not recorded.                                                      | Meeting 30 Nov, owner                          | Built                             |
| 2026-12-02 | "View order" opens where it is linked, not on the Orders tab, which lost the reader's place.                                            | Meeting 30 Nov                                 | Built; owner to confirm after use |
| 2026-12-02 | A hearing opened from a link closes straight back to the page, no detour through the hearings list.                                     | Owner                                          | Built                             |
| 2026-12-02 | Share access spelled out as a full button: the icon alone was not read as giving access.                                                | Owner and lead designer                        | Built                             |
| 2026-12-07 | Only the tabs stay pinned; the header scrolls away. Reason not recorded.                                                                | Lead designer, owner agreed                    | Built                             |
| 2026-12-07 | Tabs stay pinned when switching sections; 16px headroom above them (24px was too much).                                                 | Owner                                          | Built                             |
| 2026-12-07 | Case History's event filter restyled as the register filter; it was not read as a filter. Copy unchanged.                               | Owner                                          | Built                             |
| 2026-12-07 | Wide layouts show each case detail as its own card: one strip parted by hairlines never looked evenly divided.                          | Owner                                          | Built                             |
| 2026-12-07 | Download on upright tablets sized to its word; Make filings as wide as its menu on the desk, label and arrow kept centred as an action. | Owner (centring: recommended, not objected to) | Built                             |

## Changes and tradeoffs

- Details strip, rejected before cards: equal columns with hairlines (spacing felt
  off), content-width columns, each fact centred in its column, a fixed 48px divider
  shift (overlapped values on a four-fact case at 1024px), dividers measured to sit
  midway between facts (still not balanced).
- Tabs: a pinned header was tried first (Dec 2) and replaced by pinning the tabs only.
- Branch lines step 24px per level, so deep Case File labels are 16px narrower and
  wrap sooner.
- Scroll anchoring is switched off on `<html>` while a case page is open: the browser
  kept moving the page on tab switch.

## Verification and open work

- Checked in the sandbox (`c-1001`, disposed `c-2001`) at 375, 744, 1024 and 1440px,
  light and dark, English and Hindi for the header actions. A touch iPad in landscape or
  iPad Pro upright with touch could not be emulated (the browser fakes touch only under
  768px).
- Not checked: the court's view of the page, a case with no parties.
- Open from the meeting: the lead designer's Case File viewer without a side panel
  (not on `main` yet); whether Home and Take action skip Overview (owner unsure, maybe
  a setting); hearings as a filter inside Case History; "Case updates" vs "Case
  history" naming (PM).
