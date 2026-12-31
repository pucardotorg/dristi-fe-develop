# Advocate Hearings page and new Home

Updated: 2026-12-16
Status: in progress

## Current outcome

- `/hearings` shows the day's hearings board (`components/advocate/advocate-home.tsx`)
  without Home's greeting. It takes the rail's unbuilt Calendar slot as "Hearings", for
  every role. Breadcrumb: Hearings.
- Home (`/advocate`) is the draft 2 dashboard (`components/advocate/home-v2/`), brought over
  file for file from the archived design repo's `feature/advocate-dashboard-home` @
  658b5e06: Your hearings today, Your to-dos, Your week ahead, Recent cases, Quick actions,
  drag-to-reorder. Updates on your cases is left out. Its demo day comes through
  `lib/advocate/data/` (sandbox only; `http.ts` empty).
- All of this is one branch, `feature/advocate-hearings-and-home`, cut from the devs'
  weekly branch `weekly/2026-51` (owner, 2026-12-16), to merge into the current weekly
  branch when done.

Next: week and month views on the Hearings page with closed-day states, designed with the
owner first.

## Decisions

| Date       | Decision and reason                                                                                                                                                                                                                                                                                                                                        | Source                | Status   |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- | -------- |
| 2026-11-13 | Today's Home becomes its own Hearings page; the new dashboard becomes the advocate Home. Reason not recorded here.                                                                                                                                                                                                                                         | Owner                 | Decided  |
| 2026-12-07 | The rail item is called "Hearings" for now; may be renamed later.                                                                                                                                                                                                                                                                                          | Owner                 | Decided  |
| 2026-12-07 | The Hearings page stands in for the calendar, so it gains week and month views.                                                                                                                                                                                                                                                                            | Owner                 | Decided  |
| 2026-12-07 | The new Home leaves out "Updates on your cases" entirely: no card, no data. Reason not recorded.                                                                                                                                                                                                                                                           | Owner                 | Decided  |
| 2026-12-07 | The sandbox gets demo holidays. A weekly off day (Sunday) and a declared holiday look different.                                                                                                                                                                                                                                                           | Owner                 | Decided  |
| 2026-12-07 | Hearings takes the Calendar slot rather than adding a row, since it is the calendar's stand-in; litigants keep Calendar, as the board is the advocate's.                                                                                                                                                                                                   | Implementation choice | Replaced |
| 2026-12-16 | Litigants also see Hearings instead of Calendar. Their page will be less populated (rarely several courts a day); its design comes later.                                                                                                                                                                                                                  | Owner                 | Built    |
| 2026-12-16 | Hearings has its own feature flag, `FF_HEARINGS` (rail row and `/hearings`), as the flags file asks one per feature. `FF_CALENDAR` stays but no role draws Calendar now.                                                                                                                                                                                   | Implementation choice | Built    |
| 2026-12-07 | No greeting on the Hearings page: it is a place to work, not a landing. The desktop title moves down to stay centred on the date box.                                                                                                                                                                                                                      | Implementation choice | Built    |
| 2026-12-07 | Hearings rail icon is the calendar with a clock: the app already uses it for hearings; a gavel read as "court", a plain clock means waiting.                                                                                                                                                                                                               | Owner (my proposal)   | Built    |
| 2026-12-16 | The new Home is copied from draft 2, not redrawn, so it stays pixel-identical; only what sits under it changes (data through the repository, text in the catalogs).                                                                                                                                                                                        | Owner                 | Built    |
| 2026-12-16 | With Updates gone, Your week ahead takes the iPad's full width (it sat beside Updates there).                                                                                                                                                                                                                                                              | Owner                 | Built    |
| 2026-12-16 | The design-time `?card=` single-card view and the lighter `?busy=0` demo day are dropped; the heavy demo day stays (owner, 2026-11-19).                                                                                                                                                                                                                    | Implementation choice | Built    |
| 2026-12-16 | Home's motion (hearing rings, week bars, Quick actions' opening) plays on the first Home of the day in a tab: after a refresh, a sign-in or a new day. Coming back from another page shows the last Home at once, still.                                                                                                                                   | Owner (my proposal)   | Built    |
| 2026-12-16 | Quick actions leaving mid-opening folds shut as it slides away and returns as the plain "+" (it was left open for good).                                                                                                                                                                                                                                   | Owner                 | Built    |
| 2026-12-16 | Hearings desktop header: title at Home's greeting size (24px, was 28), month short as on Home ("DEC 2026"). Way back to today: a small Today under the calendar button (calendar raised), shown away from today with its slot kept, plus the T key. The court side's double chevrons were tried first and dropped: past the calendar they moved the title. | Owner                 | Built    |

## Verification and open work

- 2026-12-07: `/hearings` checked in the sandbox at desktop, 768 and 375px as an advocate;
  Home unchanged; litigant rail still shows Calendar. Lint, typecheck, `test:app` and
  build pass.
- 2026-12-16: new Home measured against draft 2 (preview of the design repo, 5100) at
  1440px: every card's position, size and font, and every card's text, identical (the
  right column moves up by Updates' height). Repeated after each step.
- 2026-12-16: Cases → Home in the preview: no loading flash, rings and bars drawn in place,
  Quick actions stays a "+"; a refresh plays everything again; the refresh button still
  replays the rings. Scrolling up mid-opening folds the bar (1440) and drops the label
  (375). Sign-out clearing the memory is covered by unit test only, not clicked through.
- 2026-12-16: Hearings header at 1440 and 1024: arrows, date, calendar, hairline and title
  stay put on today, a day ahead and a day gone; Today returns by click and by T; title
  centred on the date box; no sideways scroll.
- Open: courts sit Monday to Saturday (support page); whether some Saturdays are off is
  undecided. No court holiday list exists on `main`.
