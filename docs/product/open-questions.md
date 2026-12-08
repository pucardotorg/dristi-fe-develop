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

## Scrutiny review (detail integration)

- **No endpoint serves a document's content yet.** `GET /scrutiny/{case_id}/` names a
  filing's bundle documents (`document_id`, `poor_scan`) and the field each was read from,
  but the backend has no route that returns an uploaded document's bytes, and the document
  metadata carries no file or download URL. (The filing screens preview uploads from a
  copy in the uploader's own browser — IndexedDB — which the scrutiny officer, a different
  person on a different machine, does not have.) Smallest reasonable choice, pending a
  backend decision: the scrutiny workbench shows what the detail payload carries (header,
  fields, bundle list, checklist) and the document viewer says "preview not available yet"
  where there is no content. The real viewer (scans, read regions, poor-scan warnings)
  needs either a `GET` that streams a document by id or a signed/download URL on the
  document metadata — to confirm with the backend team.
- **The detail's field view now covers parties, prayer and the affidavit** (dristi-be
  #425, spec 0024 §7.2). Besides the `CHQ`/`LDN`/`JUR` date facts, the backend sends the
  complainants (with any POA holder), advocates, accused and witnesses, one group per party
  ("Complainant 1", "Accused 2"), plus `PRY` (prayer) and a new `AFF` (affidavit,
  `PRY-4`) section. Witnesses' fields come as `WIT`. So against the backend:
  - **Parties** is built from `LIT`/`ADV`/`ACC`; **Case details** from `CHQ`/`LDN`/`JUR`/
    `PRY`; **Evidence** from `WIT` plus the Documents list; **Affidavit** from `AFF`.
  - Party values are not all strings: booleans read "Yes"/"No", an address reads as one
    postal line (the police station is left off), a list (an accused's addresses, an
    advocate's clients) is joined with "; ", and `INDIVIDUAL`/`INSTITUTION` read as words.
    These words are made in the data layer, like the other backend-built text in
    `scrutiny/data/http.ts`, so they are English only for now.
  - **Evidence › Documents** is built from the detail's `bundle`, uploads only. The bundle
    now starts with the generated documents (the complaint and its affidavit, pages of the
    signed complaint at `GET /cases/{id}/complaint-pdf/`), which have no document id and
    cannot be flagged (`E09013`). They stay in the bundle, keyed `generated-<no>`, and get
    no Documents row. They show "preview not available yet" like every backend document.
- **The detail payload omits header fields the queue row carries** — case type, stage, the
  holding officer, the reason and age — and gives the parties as one `"A v. B"` string
  rather than a structured complainant/accused. The backend-built case leaves these empty
  for now; whether the detail should grow them (or the screen should read them from the
  queue row) is open.
- **Flagging, send-back and re-scrutiny's raise again are wired; forward and register are
  not yet.**
  The officer's flags now persist as they are raised (`POST /scrutiny/{id}/flags/`, with
  the composer's "Save both" mapping to the backend's `document_issue`), an edit or a
  withdrawal reaches the backend, and "Send back to advocate" raises every draft and sends
  the case to the filer (`POST …/send-back`, guarded by the detail's `workflow_version` as
  `If-Match`; a stale case asks the officer to reload). Reopening a case shows the drafts
  already on the round. Still deferred to later slices: Forward and Register (they still
  settle in the UI without a backend call) and any UI for the detail's advisory `alerts`.
  The sandbox mirrors the write path in memory for `npm run dev:sandbox`.
  - **Re-scrutiny follows the backend's flag rule (dristi-be #434/#435, spec 0024 §4.5).**
    A new round no longer copies the previous round's flags, and there is no "resolve" or
    "carried" any more. The detail's `flags.raised_last_round` (what was sent back, each
    with the filer's answer) becomes the workbench's returned round: the Changes tab,
    each row's "was" value and its "Raise again". Raise again on a returned row calls
    `POST /scrutiny/{id}/flags/{flag_id}/raise-again/`, which creates a draft edited and
    withdrawn like any other. A linked document is raised again too when it was sent back,
    else flagged afresh (so after a reload that pair may show unlinked, as with a document
    added while editing). Leaving a row alone is accepting it: every answered flag not
    raised again resolves at the officer's decision, so "accept" makes no call.
  - What the returned round leaves out: the detail does not say who sent the case back or
    when, so those stay empty. "Resubmitted" is the day of the latest answer and "by" is
    the case's advocate. Items with no row in the workbench (sections, oaths) and dates the
    chain marked (answered with their source, no answer of their own) are not listed;
    they still settle at the decision. The case history endpoint
    (`GET /scrutiny/{id}/history/`) has the send-back date if it is wanted.
  - For when Forward and Register are wired: they are refused while any draft exists, new
    or raised again (`E09006 FLAGS_MARKED`), and `acknowledge_open_items` is gone.
  - Small product decision, pending confirmation: the officer **claims the case on their
    first flag** (the workbench calls `start` lazily before the first draft), not on merely
    opening it — so reading a file does not take it off another officer's desk. The
    backend's `start` is idempotent, so this is safe to repeat.
  - Known edge: a document issue _added while editing_ an already-saved field flag is
    posted as its own document flag (the backend's "Save both" links the two only when both
    are drafted together), so after a reload that pair shows unlinked. Raising both at once
    links them correctly.

## Correcting a returned filing

- **Every flag must be answered before resubmitting** (dristi-be #435, spec 0024 §5.3).
  After a send back at Scrutiny, `POST /cases/{id}/corrections/submit/` is refused with
  `E09022 FLAGS_UNANSWERED`, naming the flags, until each is answered. Before, unanswered
  items went on to re-scrutiny. An answer is a changed value, a re-uploaded document, a
  keep-as-filed note, or (oaths only) "record again at signing"
  (`POST …/corrections/{flag_id}/rerecord/`). Changing a value back to what was flagged, or
  putting the flagged document back, unanswers the flag. A date the chain marked counts as
  answered once its source is. The repository now reads `answered`, `answerKind` and the
  allowed direct answers per item, offers `rerecordOath`, and turns `E09022` into an
  `UnansweredFlagsError` with the flag ids.
- **The correction screen still shows only the flags it has a form control for:** the
  cheque, return-memo, notice and jurisdiction dates and the cheque amount. Flags on party
  fields, the prayer, the affidavit, documents, whole sections and oaths are not shown,
  so a filing flagged on any of them cannot be resubmitted from the screen yet. When the
  backend refuses, the screen names those items so the filer knows why. Showing them (at
  least as keep-as-filed with a note, and the oath's "record again at signing" choice) is
  a design change to `correction-screen.tsx`, still to do.
- **A flag corrected on an earlier visit opens as unanswered.** The screen measures a change
  against the value the case holds when the screen opens, not the value the officer
  flagged (the corrections payload does not carry it). A keep-as-filed answer is restored
  from the backend. A correction is not, so the filer would have to keep it or change it
  again, though the backend already counts it answered.

## Employee accounts and sign-in

- **Court sign-in needs an employee account** (dristi-be #417 and #447, spec 0042). Only
  an account marked `is_employee` holds court access, and `POST /sessions/` now says
  which it is. Court sign-in refuses a non-employee account by name and ends its session.
  A backend that does not send the flag yet is judged by its court access, as before.
  Employees skip the citizen terms gate on the backend, so court sign-in needs nothing
  for terms.
- **An employee on the citizen sign-in is sent to the court sign-in.** An employee
  account has no citizen role, so the citizen portal has no home for it (before, it got
  "couldn't reach the server"). The session is ended and the screen links to
  `/employee/login`. Smallest reasonable choice: turning them away rather than letting
  one account use both portals. To confirm with product.
- Not done here: choosing and switching courtroom after sign-in is already the
  sign-in's courtroom picker (spec 0042 §6). An administrator password reset and email
  or username login are out of the backend's scope too.

## Evidence still needed

- Confirmed product requirements / JTBD from PUCAR (not only statutory Requirements).
- Which practice-note observations ([domain/practice-notes.md](domain/practice-notes.md))
  are in scope to design for vs background context only.

When answers exist, add a `docs/product/` layer (e.g. personas, journeys) rather than
folding assumptions into `domain/`.
