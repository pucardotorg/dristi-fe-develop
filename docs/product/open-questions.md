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
- **The detail's field view is only the §138 date facts.** The backend's
  `scrutiny/ports.py` `fields()` builds its catalogue solely from cheque / return-memo /
  legal-demand-notice evidence dates plus jurisdiction & limitation dates (`CHQ`/`LDN`/
  `JUR`) — it emits **no** Litigant/Advocate/Accused (Parties), Prayer, Witnesses or
  Documents (`DCM`) field sections, even when the case has complainant/accused
  participants (confirmed against a real `UNDER_SCRUTINY` case: catalogue `{CHQ, LDN, JUR}`
  only, yet 2 participants exist). So against the backend:
  - **Case details** is built from the `CHQ`/`LDN`/`JUR` fields.
  - **Evidence › Documents** is built from the detail's `bundle` (every case document),
    not from a field section — each row links to its bundle page.
  - **Parties** and **Affidavit** have no source in the response (only `case.parties`, a
    `"A v. B"` string; no affidavit field, bundle item or `case` key), so those tabs do
    not appear. Surfacing Parties from `CaseParticipant`, and the generated affidavit in
    the bundle (spec 0024), is a backend change — tracked in the backend note. The sandbox
    still shows all four tabs from the full e-filing draft.
- **The detail payload omits header fields the queue row carries** — case type, stage, the
  holding officer, the reason and age — and gives the parties as one `"A v. B"` string
  rather than a structured complainant/accused. The backend-built case leaves these empty
  for now; whether the detail should grow them (or the screen should read them from the
  queue row) is open.
- **The detail's flags, alerts and `allowed_actions` are not shown yet.** The current
  workbench has no UI for the backend's draft/carried flags, advisory alerts, or the
  per-caller allowed-action list; surfacing them (and the scrutiny write-actions:
  claim/flag/forward/send-back) is a later slice.

## Evidence still needed

- Confirmed product requirements / JTBD from PUCAR (not only statutory Requirements).
- Which practice-note observations ([domain/practice-notes.md](domain/practice-notes.md))
  are in scope to design for vs background context only.

When answers exist, add a `docs/product/` layer (e.g. personas, journeys) rather than
folding assumptions into `domain/`.
