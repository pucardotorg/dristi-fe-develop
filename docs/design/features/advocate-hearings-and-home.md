# Advocate Hearings page and new Home

Updated: 2026-12-16
Status: in progress

## Current outcome

- `/hearings` shows the day's hearings board (`components/advocate/advocate-home.tsx`)
  without Home's greeting. It takes the rail's unbuilt Calendar slot as "Hearings", for
  every role. Breadcrumb: Hearings.
- Home (`/advocate`) is unchanged for now.

Planned, in this order, each its own PR: week and month views on the Hearings page with
closed-day states; a data layer for the new Home; the new Home (draft 2 dashboard, from
the archived design repo's `feature/advocate-dashboard-home`) in two parts.

## Decisions

| Date       | Decision and reason                                                                                                                                                      | Source                | Status   |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------- | -------- |
| 2026-11-13 | Today's Home becomes its own Hearings page; the new dashboard becomes the advocate Home. Reason not recorded here.                                                       | Owner                 | Decided  |
| 2026-12-07 | The rail item is called "Hearings" for now; may be renamed later.                                                                                                        | Owner                 | Decided  |
| 2026-12-07 | The Hearings page stands in for the calendar, so it gains week and month views.                                                                                          | Owner                 | Decided  |
| 2026-12-07 | The new Home leaves out "Updates on your cases" entirely: no card, no data. Reason not recorded.                                                                         | Owner                 | Decided  |
| 2026-12-07 | The sandbox gets demo holidays. A weekly off day (Sunday) and a declared holiday look different.                                                                         | Owner                 | Decided  |
| 2026-12-07 | Hearings takes the Calendar slot rather than adding a row, since it is the calendar's stand-in; litigants keep Calendar, as the board is the advocate's.                 | Implementation choice | Replaced |
| 2026-12-16 | Litigants also see Hearings instead of Calendar. Their page will be less populated (rarely several courts a day); its design comes later.                                | Owner                 | Built    |
| 2026-12-16 | Hearings has its own feature flag, `FF_HEARINGS` (rail row and `/hearings`), as the flags file asks one per feature. `FF_CALENDAR` stays but no role draws Calendar now. | Implementation choice | Built    |
| 2026-12-07 | No greeting on the Hearings page: it is a place to work, not a landing. The desktop title moves down to stay centred on the date box.                                    | Implementation choice | Built    |
| 2026-12-07 | Hearings rail icon is the calendar with a clock: the app already uses it for hearings; a gavel read as "court", a plain clock means waiting.                             | Owner (my proposal)   | Built    |

## Verification and open work

- 2026-12-07: `/hearings` checked in the sandbox at desktop, 768 and 375px as an advocate;
  Home unchanged; litigant rail still shows Calendar. Lint, typecheck, `test:app` and
  build pass.
- Open: courts sit Monday to Saturday (support page); whether some Saturdays are off is
  undecided. No court holiday list exists on `main`.
