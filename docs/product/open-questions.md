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
- Filing Preview on an incomplete filing: the e-filing PRD (§5 Gating, §16) opens Preview
  only once every mandatory field is filled, so the complaint PDF is never rendered from
  incomplete data. The app keeps Preview open (owner, 2026-11-30): its summary is drawn
  from the draft and lists what is left (missing fields, missing documents, and whether
  the filer is on the case, `FIL-06`), and its Complaint PDF is fetched on an incomplete
  filing too, with blanks printed as they are (owner, 2026-12-03). Only signing and
  paying need everything in place: Sign stays locked until the filing is complete
  (issue #82). Does the PM accept this, or should the PRD change?
- E-filing documents (owner direction, 2026-12-03): upload limits and formats (the app
  refuses files over 15 MB and anything but a photo or a PDF, a stand-in nobody has
  confirmed); whether several photos can make one document; what "natively digital"
  means to a filer and whether the label may carry a definition, and which states turn
  it on (`nativelyDigitalColumn`); whether the reply (`DCM-6`) is required once a reply
  is received (the app keeps it optional); and while signing, whether documents lock (as
  built) or edits void the signatures (§20.2). Proof of reasons for delay (`DCM-8`) has
  no upload slot yet, so the Documents step cannot ask for it. `FIL-06`'s wording on
  Preview is a placeholder until the PRD's text is used.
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
- Court rail (court side), built to `navigation.md` v0.87 §3.1:
  - **Where court staff land.** The court home page is not described (`navigation.md`
    `Q-1`), and Dashboard and Registers comes after launch (`NAV-51`). At launch the
    rail has no row for `/employee`, where sign-in lands; All cases is the first row.
  - **Configurations** is not in the PRD's panel; the Account item has only name,
    courtroom and sign out (`NAV-65`). It stays in the profile menu behind
    `FF_COURT_CONFIGURATIONS`, so it is gone at launch. Should it go, or be specified?
  - **Screens with no item**: Approve copy application (`NAV-68`, no role approves copy
    applications), Sign orders (orders are signed from Pending orders, `SGN-02`) and the
    four separate signing queues still open by URL. Should any be retired?
  - **Withdrawn roles** Application onboarder (court-roles v10.8) and Evidence marker
    (v10.16) are still held in `lib/employee/seat-roles.ts`, because screens still read
    them (Mark as evidence reads Evidence marker; `EVM-26` gives it to Order drafter and
    Order signer).

- Order screen (court side), from the design review of 10 Dec 2026:
  - **Sign now beside Send for signing.** The designer asked for Send for signing to
    become a split button with _Sign now_. `SND-01` makes Send for signing the footer's
    only primary action, and only an order signer may sign (court-roles: a Typist holds
    order drafter and data filler, never signer). For a magistrate holding both roles it
    could save a step, but no PRD says so. Raised for product as a PRD change; not built.
  - **The readiness line.** A footer line names what still holds the send (attendance,
    order text, next hearing; `SND-02`, `SND-03`, `ATT-04`) and a refused send goes to the
    first one. The order items' mandatory gaps also hold the send (owner, 2026-11-27),
    which `SND-04` does not ask for; should they?

## Case file

From the Case File PRD (`case-file.md`, PRDs branch of dristi-be), and from building
its index in the app.

- **PRD `Q-5`: pages generated on download.** The cover page for each section or
  document, the cover page for the case file as a whole, and the format of the index
  (§5.1). The app's downloaded PDF keeps its existing cover, index and docket pages until
  these are set.
- **PRD `Q-10`: the title of a document submitted with a bail bond.** Until a PRD sets
  it, the case file has no name to show for it (§3.1). Blocking in the PRD. The sandbox
  names its one "Document attached: Surety bail bond of S. Mohanan" meanwhile.
- **PRD `Q-11`: Zimni orders.** In Punjab & Haryana, should Zimni orders be shown
  separately from normal orders? The app shows them with the other orders, as §1 says
  today.
- **The accused's written statement and the plea / examination under section 313 CrPC
  (351 BNSS).** No §1 category names them since v33 dropped the four kinds of recorded
  statement. The sandbox's choice: the plea record and the 351 questionnaire sit in
  Recorded statements, the accused's signed statement in Other documents. Both choices decide
  whether the paper can be marked as evidence and where an order links to it.

## Evidence still needed

- Confirmed product requirements / JTBD from PUCAR (not only statutory Requirements).
- Which practice-note observations ([domain/practice-notes.md](domain/practice-notes.md))
  are in scope to design for vs background context only.

When answers exist, add a `docs/product/` layer (e.g. personas, journeys) rather than
folding assumptions into `domain/`.
