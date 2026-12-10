# View Case: header, Overview and linked records

Updated: 2026-12-10
Status: implemented on `feature/view-case-meeting-fixes`; checked in the sandbox at
375, 744, 1024 and 1440px, light and dark; not yet reviewed by engineering. PRD check
fixes (last section) implemented on `feature/view-case-prd-fixes`, built on it.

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

## PRD check fixes (2026-12-10)

Gaps found by checking View Case against view-case.md v1.88 in dristi-be, fixed on the
owner's review. Kept in its own section so this branch and the access code branch
(#111) do not edit the same lines of this record.

### Outcome

- Stage on a closed case: Post-Judgement or Post-Disposal, outcome badge beside it
  (DET-04; `closingStage`, `lib/cases/header.ts`).
- Earlier case numbers name their lifecycle point: "Generated at filing on …"
  (DET-02; `caseNumberPoint`, Kerala formats).
- Submit documents only once the case is registered, both sides (ACT-02, DSB-29;
  `canSubmitDocuments`).
- Case updates: the court's grouped list on both sides, built from the open case,
  newest down to and including the last order (§5, §5.2, OVW-18; `caseUpdates`,
  `lib/cases/case-updates.ts`). Each application and each round of process is one line
  that opens to its events; the last order keeps the court's look, "Last order" under
  its name and its diary text in full (OVW-16, OVW-17).

### Decisions

| Date       | Decision and reason                                                                                                                                                                                                                                                                                                                                                                                                                                      | Source              | Status |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- | ------ |
| 2026-12-10 | Closed case keeps its stage, with the outcome beside it, as DET-04 says. Compounded counts as Post-Disposal (the PRD calls it Settled); asked of the PM.                                                                                                                                                                                                                                                                                                 | Owner, PRD check    | Built  |
| 2026-12-10 | Earlier case numbers say where they came from, as DET-02 says. Reverses Sept 18 ("the format already tells an advocate").                                                                                                                                                                                                                                                                                                                                | Owner, PRD check    | Built  |
| 2026-12-10 | Submit documents waits for registration (DSB-29); the rule was missed when Make filings was widened.                                                                                                                                                                                                                                                                                                                                                     | Owner               | Built  |
| 2026-12-10 | Case updates go down to the last order, the same list on both sides; the court's demo listing history (the same on every case) is gone from Overview.                                                                                                                                                                                                                                                                                                    | Owner, PRD check    | Built  |
| 2026-12-10 | Grouping is back, with the court's list on both sides (§5 "the same on the court side and the citizen side"), each case's own updates. Replaces the flat list built earlier the same day.                                                                                                                                                                                                                                                                | Owner, PRD check    | Built  |
| 2026-12-10 | Advocate side gets a lean list instead: one line per update, category and date under it, no grouping (OVW-18 says groups "can be" shown). The grouped list was too crowded there. The court keeps the grouped list, so the two sides differ, against §5 ("the same on both sides").                                                                                                                                                                      | Owner               | Built  |
| 2026-12-10 | Update names follow the event catalogue (Events.pdf, "authoritative list of case updates events"; OVW-19), both sides: Case Filed, Order Issued - {Title}, Cognizance Taken, Application - {type} filed/onboarded/{number} Accepted, Documents Submitted by {side}, {Process} Issued/Sent/Status Updated. An application or process line on the advocate side reads as its latest event. Hearing lines and the Submissions category are not yet aligned. | Owner               | Built  |
| 2026-12-10 | Last order keeps the court's look as it is: badge under the name, diary text in full. Replaces the name-line badge and three-line cap.                                                                                                                                                                                                                                                                                                                   | Owner               | Built  |
| 2026-12-10 | Links in the list open a new browser tab, as on the court's order screen. The PRD does not say; kept as the court has it, so the component is unchanged.                                                                                                                                                                                                                                                                                                 | Reason not recorded | Built  |

### Changes and tradeoffs

- Each line shows its category (OVW-09), on both sides, only in Case updates; the
  court's order screen Case history is unchanged. Names come from the event catalogue (OVW-19); {type} is the application's
  type, so "Production of documents — complainant's GST returns" reads as "Production
  of documents". An accepted application with no order on the register is dated by its
  decision date.
- A process thread is one round to one person, with each channel's latest status as a
  step; channels still waiting to go out have no step. Only `c-1001` has process data.
- An order with no diary text (a disposal without its own order) shows no summary line.

### Verification and open work

- Checked in the sandbox on `c-1001`, `c-1003` (Scrutiny) and disposed `c-2001`,
  advocate and court, at 375px and desktop width, light. Dark was forced by class:
  every badge on the page looked faded, existing ones too, so not judged. Tablets not
  checked. Demo data lists an ST number as older than the current CMP number on
  `c-1001`, which the new labels make visible; the fixture, not the rule, is off
  (case-numbers.md CNO-13).
- Still open from the PRD check: court Share access contents (ACT-04), the access code
  placement (call on Dec 10), the event catalogue for update names and categories
  (OVW-09, OVW-19), the Document submitter role (ACT-03, developers).
