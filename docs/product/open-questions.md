# Open questions (product lens)

These docs intentionally stay on the **domain / reference** side of the line. The items
below are **not answered** by the product docs or the domain snapshot. Do not invent answers
in orientation docs until PUCAR confirms them.

## Users and personas

- Who logs into DRISTI in each state deployment?
- Which domain actors are in-product users vs external counterparts?
- Are primary users advocates, court staff, institutional filers, litigants, or a mix?
- How does that differ between Kerala (individual / low volume) and Gujarat (bulk institutional)?

## Product journeys and scope

- Which national §138 stages are in-product workflows vs off-platform / integrated systems?
- What is v1 scope per state (filing only, full trial support, bulk ops, etc.)?
- How does DRISTI sit relative to CIS, eCourts, NJDG, NSTEP for each role?
- Joining a case, shared vakalatnama: the first advocate names and pays for the others,
  who are recognised and let in without paying. If an advocate is added by mistake, how
  is their access undone? An accept-the-invite step and removal before acceptance were
  suggested and deferred (owner, 2026-10-13); today the only route is a support ticket.
- Filing drafts: where should a draft's working copy live once the backend can hold it?
  Today it stays in the filer's browser in every build, while each step saves to the
  backend case. A draft does not follow the filer to another device, and clearing the
  browser's data loses it while its backend case remains. Options and the questions for
  the backend team are tracked in issue #52.
- Filing drafts, where the filer is: the step they were last on, the steps they have
  opened and the notices they have dismissed are kept in this browser's localStorage, one
  key per draft (issue #79). Discarding a draft in this browser removes its key; nothing
  else does: a filed draft, or one discarded on another device, keeps its key, and no key
  expires. How long should this be kept, and should it be cleared when the filing leaves
  the draft stage? Another device starts from the first step, with no ticks and nothing
  dismissed.

- Process management (feature/process-management-edit, iteration 6). Choices made so the
  screen could be built, each the smallest that fits; confirm or correct:
  - **Errored processes that a resend cannot fix.** `DSP-11` allows resending any errored
    process but does not separate a wrong number or unknown station from a timeout. The
    sandbox lets both be resent; a wrong destination fails again. How it gets fixed (a
    fresh order, an edit) is open.
  - **The Post officer seat.** Its roles cover e-Post only (court-roles §3), which is
    post-launch (process.md §13.1), so it holds nothing on this screen. The rail still
    shows it the row; should the seat exist at launch?
  - **Envelopes one at a time or in stacks** at the counter: the screen offers both
    (type-and-Enter, and ticking rows).
  - **Delivery words**: process.md says Delivered / Not delivered; warrants, proclamations
    and attachments use Executed / Not executed. The screen uses both by type.
  - **Fee due pill.** process.md §15 lists a view of processes waiting for their court fee
    as a future enhancement; the screen has it now as its own pill under To sign, with no
    act. A process owing both envelope and fee sits under Envelope due only.
  - **The process fee** column shows wherever a fee is recorded; states with no fee
    (Gujarat, Punjab & Haryana) need the backend to say so before the column can hide.

## Evidence still needed

- Confirmed product requirements / JTBD from PUCAR (not only statutory Requirements).
- Which practice-note observations ([domain/practice-notes.md](domain/practice-notes.md))
  are in scope to design for vs background context only.

When answers exist, add a `docs/product/` layer (e.g. personas, journeys) rather than
folding assumptions into `domain/`.
