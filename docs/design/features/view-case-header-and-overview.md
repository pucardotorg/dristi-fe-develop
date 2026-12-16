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
  in equal columns, at least 10rem each, wrapping to a second row when they do not fit
  (`case-overview.tsx`).
- **Access code** beside the advocates, for the case's parties (litigant profile) and
  the advocates on its vakalatnama; not for office staff, the clerk profile or the
  court (`lib/cases/access-code.ts`). Hidden as six dots until the eye shows it; shown,
  it copies like the case number. A case without a code shows no card. The case peek
  (Cases, Home) shows it too, under the two sides, for the same people
  (`access-code-value.tsx`, shared by both).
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

| Date       | Decision and reason                                                                                                                                                                                | Source                                         | Status                            |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- | --------------------------------- |
| 2026-12-02 | Case details leave the header for their own card on Overview. Reason not recorded.                                                                                                                 | Meeting 30 Nov, owner                          | Built                             |
| 2026-12-02 | "View order" opens where it is linked, not on the Orders tab, which lost the reader's place.                                                                                                       | Meeting 30 Nov                                 | Built; owner to confirm after use |
| 2026-12-02 | A hearing opened from a link closes straight back to the page, no detour through the hearings list.                                                                                                | Owner                                          | Built                             |
| 2026-12-02 | Share access spelled out as a full button: the icon alone was not read as giving access.                                                                                                           | Owner and lead designer                        | Built                             |
| 2026-12-07 | Only the tabs stay pinned; the header scrolls away. Reason not recorded.                                                                                                                           | Lead designer, owner agreed                    | Built                             |
| 2026-12-07 | Tabs stay pinned when switching sections; 16px headroom above them (24px was too much).                                                                                                            | Owner                                          | Built                             |
| 2026-12-07 | Case History's event filter restyled as the register filter; it was not read as a filter. Copy unchanged.                                                                                          | Owner                                          | Built                             |
| 2026-12-07 | Wide layouts show each case detail as its own card: one strip parted by hairlines never looked evenly divided.                                                                                     | Owner                                          | Built                             |
| 2026-12-07 | Access code card beside the advocates, hidden until shown, copyable once shown, for parties and vakalatnama advocates only. Reason: the join flow already tells people parties can share the code. | Lead designer; copy-once-shown by owner        | Built                             |
| 2026-12-07 | The access code also in the case peek, under the two sides, same people and same behaviour. Reason not recorded.                                                                                   | Lead designer                                  | Built                             |
| 2026-12-07 | Download on upright tablets sized to its word; Make filings as wide as its menu on the desk, label and arrow kept centred as an action.                                                            | Owner (centring: recommended, not objected to) | Built                             |

## Changes and tradeoffs

- Details strip, rejected before cards: equal columns with hairlines (spacing felt
  off), content-width columns, each fact centred in its column, a fixed 48px divider
  shift (overlapped values on a four-fact case at 1024px), dividers measured to sit
  midway between facts (still not balanced).
- Tabs: a pinned header was tried first (Dec 2) and replaced by pinning the tabs only.
- Branch lines step 24px per level, so deep Case File labels are 16px narrower and
  wrap sooner.
- Five detail cards (a disposed case with its access code) at 1024px with the side
  menu open cut names short in one row, so cards wrap below 10rem; the fifth then
  sits alone on a second row.
- The seeded task cases (`tw-*`) had no codes, so the peek showed none on most of
  the cases Cases and Home open first; each now has a demo code from its id.
- Copying while hidden was offered and not chosen: it needs a second button, unlike
  the case number.
- Scroll anchoring is switched off on `<html>` while a case page is open: the browser
  kept moving the page on tab switch.

## Verification and open work

- Checked in the sandbox (`c-1001`, disposed `c-2001`) at 375, 744, 1024 and 1440px,
  light and dark, English and Hindi for the header actions. A touch iPad in landscape or
  iPad Pro upright with touch could not be emulated (the browser fakes touch only under
  768px).
- Access code checked as: advocate on the vakalatnama (shown), advocate with office
  access (hidden), litigant (shown), clerk (hidden), court (hidden). In the peek:
  the first ten cases on Cases (shown exactly where the viewer is on the
  vakalatnama), six from Home, clerk (hidden), litigant (shown), at 1440 and 375px;
  copying could not be tried there (the browser pane refuses the clipboard). The five-card
  wrap was checked by adding a card in the browser, not on a real case: no demo case
  is both disposed and on the viewer's vakalatnama.
- Not checked: a case with no parties.
- Open: whether the backend gives parties the code, one code per case or per side,
  and when a case gets one (`docs/product/open-questions.md`). Litigants see the code
  on the same case page advocates use; that page has no litigant-specific layout yet.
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

### Decisions

| Date       | Decision and reason                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Source           | Status |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | ------ |
| 2026-12-10 | Closed case keeps its stage, with the outcome beside it, as DET-04 says. Compounded counts as Post-Disposal (the PRD calls it Settled); asked of the PM.                                                                                                                                                                                                                                                                                                                            | Owner, PRD check | Built  |
| 2026-12-10 | Earlier case numbers say where they came from, as DET-02 says. Reverses Sept 18 ("the format already tells an advocate").                                                                                                                                                                                                                                                                                                                                                           | Owner, PRD check | Built  |
| 2026-12-10 | Submit documents waits for registration (DSB-29); the rule was missed when Make filings was widened.                                                                                                                                                                                                                                                                                                                                                                                | Owner            | Built  |
| 2026-12-10 | Case updates left as on `main`: Abhiram takes them up. The changes built for them on this branch were undone.                                                                                                                                                                                                                                                                                                                                                                       | Owner            | Undone |
| 2026-12-10 | Court Take action lists the open case's own tasks (OVW-11, OVW-13): review and decide applications with due dates (ALC-03, ALC-21), then orders to sign. Before, every case showed the same two demo tasks.                                                                                                                                                                                                                                                                         | Owner, PRD check | Built  |
| 2026-12-10 | Task button says Act, as OVW-14 says. The button is shared, so every case tab's task list says Act.                                                                                                                                                                                                                                                                                                                                                                                 | Owner, PRD check | Built  |
| 2026-12-10 | Mark as evidence is not offered on a document that already has an exhibit number, the sample case's own included (CFL-31).                                                                                                                                                                                                                                                                                                                                                          | Owner, PRD check | Built  |
| 2026-12-10 | Case File index gets Select: tick documents, then Download them as one PDF or, for the court, Mark them as evidence together, numbered in a row (CFL-24, CFL-26). Same bar grammar as the filings list.                                                                                                                                                                                                                                                                             | Owner, PRD check | Built  |
| 2026-12-10 | Download case file lists the sections on screen with numbers and sub-sections, and can leave out linked kinds (CFL-10 to CFL-12). Nothing chosen: message and focus, not a greyed button.                                                                                                                                                                                                                                                                                           | Owner, PRD check | Built  |
| 2026-12-10 | The selection bar floats at the bottom right of the window (over the panel on phones), rising when a document is ticked, as the filings list's does. At the foot of the list it sat below the fold.                                                                                                                                                                                                                                                                                 | Owner            | Built  |
| 2026-12-10 | Phones and upright tablets: the Case File panel keeps its heading, with Select beside it, while the list scrolls; its bar sits higher, count and Clear on one line, a Download icon and a wide Mark as evidence on the next. The document's view switch and actions sit above its title. Partly reverses Sept 21 for touch only.                                                                                                                                                    | Owner            | Built  |
| 2026-12-10 | Case File Select is a normal-size outline button. On the desk the selection bar centres over the page column and stacks the count and Clear above Download and Mark as evidence.                                                                                                                                                                                                                                                                                                    | Owner            | Built  |
| 2026-12-10 | The document's view switch and actions keep the far right on the desk and tablets (switch left, actions right on phones). On the desk the title sits level with them, badges under it; when it can't fit, they move above it, never below. On tablets and phones the title sits under them. Replaces the Sept 21 shared row.                                                                                                                                                        | Owner            | Built  |
| 2026-12-10 | An application in the case file reads as its data under Digital, laid out as the complaint's (CFL-21).                                                                                                                                                                                                                                                                                                                                                                              | Owner, PRD check | Built  |
| 2026-12-10 | Each state's court profile says whether the one-PDF download is offered (CFL-15). Off for Punjab & Haryana only as a prototype setting, to show both ways; open question.                                                                                                                                                                                                                                                                                                           | Owner, PRD check | Built  |
| 2026-12-10 | Notice/Process Status: a round with two process types is one card per type, "Round 3: Proclamation" and "Round 3: Attachment" (SVC-19). Each process carries its own type.                                                                                                                                                                                                                                                                                                          | Owner, PRD check | Built  |
| 2026-12-10 | Each signed process has View process beside its channel, opening the PDF sent in a new tab (SVC-22). The demo opens the compiled processes PDF as a stand-in.                                                                                                                                                                                                                                                                                                                       | Owner, PRD check | Built  |
| 2026-12-10 | Order issued names the order by its title from the orders register, as a link, with the date beside it, like Linked hearing (SVC-08).                                                                                                                                                                                                                                                                                                                                               | Owner, PRD check | Built  |
| 2026-12-10 | Fee paid on shows the Documents tab's grey dash while unpaid; the PRD says "nothing". Screen readers hear "Not paid yet" (SVC-09).                                                                                                                                                                                                                                                                                                                                                  | Owner            | Built  |
| 2026-12-10 | Custom process added as a process type (SVC-05). No demo round uses it yet.                                                                                                                                                                                                                                                                                                                                                                                                         | Owner, PRD check | Built  |
| 2026-12-10 | View process carries the new-tab icon and "(opens in a new tab)" for screen readers, as the filing screens' Edit formats link does.                                                                                                                                                                                                                                                                                                                                                 | Owner            | Built  |
| 2026-12-10 | Process channels and statuses are process.md's (SVC-15: §6.2, §10.1), with Executed and Not executed for warrant, proclamation and attachment. Demo: Registered post is RPAD, Police is Police (RPAD). Later the tab could read Abhiram's process data once PR #106 merges.                                                                                                                                                                                                         | Owner, PRD check | Built  |
| 2026-12-10 | Orders column header says Diary text, not BoTD (ORD-02, ORD-09).                                                                                                                                                                                                                                                                                                                                                                                                                    | Owner, PRD check | Built  |
| 2026-12-10 | Order type (Normal, Roznama, Zimni) shows in Gujarat and Punjab & Haryana only (ORD-11, OTY-01). Demo: orders started from a hearing are Roznama or Zimni (OTY-03).                                                                                                                                                                                                                                                                                                                 | Owner, PRD check | Built  |
| 2026-12-10 | Court staff see draft and pending-signature orders first, with a badge; opening one opens that order where it is worked: a draft in its order editor, one pending signature on its page in Pending orders (ORD-04 to ORD-06). Overview's Sign the order task opens the same page. Parties still see published only. Demo: the draft is on Fathima Beevi's case (c-1009, hearing h-250), the only case with a court-side draft; Sunil Varghese's pending-signature order is h-241's. | Owner, PRD check | Built  |
| 2026-12-10 | Gujarat's Orders & Notifications gains Roznamas: each published normal order's Roznama, "Roznama - [date]", opening like an order (ORD-01, DEN-06).                                                                                                                                                                                                                                                                                                                                 | Owner, PRD check | Built  |

### Verification and open work

- Checked in the sandbox on `c-1001`, `c-1003` (Scrutiny) and disposed `c-2001`,
  advocate and court, at 375px and desktop width, light. Dark was forced by class:
  every badge on the page looked faded, existing ones too, so not judged. Tablets not
  checked. Demo data lists an ST number as older than the current CMP number on
  `c-1001`, which the new labels make visible; the fixture, not the rule, is off
  (case-numbers.md CNO-13).
- Still open from the PRD check: court Share access contents (ACT-04), the access code
  placement (call on Dec 10), the Document submitter role (ACT-03, developers). Case
  updates (§5.2, OVW-07 to OVW-19) are with Abhiram.
