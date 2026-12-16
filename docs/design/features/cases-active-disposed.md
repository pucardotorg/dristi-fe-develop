# Cases: Active and Disposed tabs

Updated: 2026-11-30
Status: implemented (branch `feature/design-feedback-cases`, not pushed)

## Current outcome

The Cases page opens on **Active cases** (ongoing and long pending). **Disposed cases**
is a second tab on the same page. Each tab shows its count, and the count follows
search and Bookmarked, so a search for a party name shows a disposed case of that name
before the tab is opened.

- Logic: `apps/dristi-app/src/lib/cases/query.ts` (`view`, `countCasesByView`), tests in
  `query.test.ts`.
- Tabs: `apps/dristi-app/src/components/cases/cases-view-tabs.tsx`, the case page's own
  section strip (`STRIP_*` from `case-section-tabs.tsx`).
- Filters: in Active, Status offers Ongoing and Long pending register only. In Disposed,
  there is no Status group and Stage reads Outcome.
- URL: Active is `/cases`; Disposed is `/cases?view=disposed`. Older links with only
  `status=disposed`, the disposed folder or an outcome folder open Disposed.

## Decisions

| Date       | Decision and reason                                                                                                                                                                                                         | Source                 | Status             |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | ------------------ |
| 2026-09-09 | Tabs became filters: Ongoing, Long pending and Disposed were "filters wearing tabs" (commit 78bd45cd).                                                                                                                      | Owner                  | Superseded in part |
| 2026-11-30 | Default list holds active cases only; disposed cases are all but archived and cases often share party names, so they must not mix in (tracker row 300).                                                                     | Tracker row 300, owner | Decided            |
| 2026-11-30 | Two tabs, Active and Disposed. Bookmarked stays the on/off lens over either tab, because a bookmarked case can be disposed and a Bookmarked tab would bring disposed cases back into view by default.                       | Owner                  | Decided            |
| 2026-11-30 | Disposed leaves the Status filter; Status keeps Ongoing and Long pending register, on Active only.                                                                                                                          | Owner                  | Decided            |
| 2026-11-30 | Tab counts follow search, Bookmarked, type, advocates and filed period, not one tab's status or stage.                                                                                                                      | Implementation choice  | Implemented        |
| 2026-11-30 | Switching tab keeps search and Bookmarked, drops Active's status pick and the stage or outcome filter.                                                                                                                      | Implementation choice  | Implemented        |
| 2026-11-30 | Under `md` (phones, iPad mini upright at 744) the two tabs split the row equally; wider screens, upright iPad Air and Pro included, keep the case page's widths.                                                            | Owner                  | Implemented        |
| 2026-11-30 | Toolbar: Share, Columns, Filters and search one group 8px apart; room for a 3-digit count on an upright iPad mini with the menu open; icon buttons at least 40px wide.                                                      | Owner                  | Implemented        |
| 2026-11-30 | Wide cards (36rem and up, by the card's own width) put the stage beside the parties, one line shorter (iPad Pro upright).                                                                                                   | Owner                  | Implemented        |
| 2026-11-30 | On a touch tablet in landscape the Cases list shows the table only when it has room (63rem, about 949px of table); otherwise cards (iPad mini landscape). A mouse keeps the table. Other case screens keep the shared rule. | Owner                  | Implemented        |
| 2026-11-30 | Toolbar folds to icons wherever its labels would push past the heading (menu open at 1024), instead of a second line.                                                                                                       | Owner                  | Implemented        |

## Changes and tradeoffs

- Rejected: three tabs (Active, Disposed, Bookmarked). A disposed bookmark would show
  in the Bookmarked tab without being asked for.
- Rejected: keeping Disposed as a filter. It hides the disposed list behind the Filters
  sheet; the row asks for it to be findable on the same page.
- "Showing X of Y cases" now counts out of the open tab, not the whole book.
- The phone hairline under the page header is replaced by the tab strip's own rule.

## Verification and open work

- Checked in the sandbox preview: desktop 1280, phone 375 (tabs 40px tall, no sideways
  scroll), Active and Disposed lists, Filters sheet groups in each tab, a party-name
  search showing "Active cases (0) · Disposed cases (1)", and an old `?status=disposed`
  link opening Disposed. Dark mode only spot-checked.
- Not seen on screen: the "No active cases" and "No disposed cases" empty states (demo
  data has cases in both tabs).
- `query.test.ts` runs with `node --import tsx --test`; `test:app` does not list
  `src/lib/cases` yet (that fix is on `chore/run-every-test`).
- Hindi carries the English text for the new keys until a reviewed translation exists.
- Not seen on screen: a touch tablet in landscape (the emulator fakes touch only under
  768px). The container rule was confirmed compiled; check the iPad mini landscape
  in the browser's device mode.
- Data: the cases list is not connected to the backend yet (`lib/cases/data/http.ts`
  implements nothing), so every case, stage and outcome here is demo data. The five
  outcomes (Convicted, Acquitted, Compounded, Withdrawn, Complaint dismissed) came in
  with the Your-Cases flow on 2026-08-26 and are not traced to `docs/product/`. Which
  outcomes the backend records is unconfirmed. Note `order-templates.md` row 14: a
  withdrawal under Section 280 BNSS ends in acquittal, so "Withdrawn" may not be a
  separate recorded outcome.
