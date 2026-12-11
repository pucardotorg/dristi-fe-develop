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
- E-filing payment that fails or stays pending: the PRD leaves failure, timeout and
  reconciliation to engineering (`efiling.md` §19.4, §21). The front end uses these draft
  rules until they are confirmed. Failed: the window opens on "Payment didn't go through. If any amount was debited, it will be refunded. You can try again.", and Try again returns to the bill. It does not promise nothing was taken: e-GRAS sometimes debits and refunds later (engineering, 9 Dec). When
  the gateway gives a reason (the payment's `failure_message`), it is shown as given, under
  "Reason"; it is the provider's text and is not translated. Cancelled (the payer backed out on the bank's
  page): told the same as failed. e-GRAS does not report a cancel; the backend's
  `CANCELLED` comes only from Dristi's own cancel call, so in practice a cancel stays
  pending. No internet (the app cannot reach our server): "Couldn't connect. Check your
  internet connection and try again. No money was debited.", with Try again. Gateway down
  (E06015, our server cannot reach e-GRAS; the payer's connection is fine): "Payment
  service isn't available right now. No money was debited. Try again in a few minutes.",
  with Try again. If only a status check gets no answer, the pending window stays and
  says which of the two it was, in place.
  Refused (E06014: the gateway rejected the request over our own setup, such as department
  codes, scheme mapping or the amount; also the server returning no bank page, or a bank
  page address we cannot trust): "Payment couldn't be started. No money was debited. Try
  again later, or contact support if it keeps happening.", with no reason line (the reason
  is technical) and Contact support instead of Try again, since a retry fails the same way
  until the backend is fixed. Open: whether e-GRAS ever turns a cancelled payment into
  failed, and after how long; until it does, the payer sees pending and cannot pay again. Pending: the draft keeps the attempt (reference,
  amount, last checked), Pay stays closed so the fee cannot be taken twice, and the filer
  can only check its status. Open: how long a payment may stay pending before the gateway
  calls it failed; whether the filer can edit or delete the draft while it is pending;
  whether the payment-pending notification (batch 17) also covers this case; and the
  copy, which needs PM sign-off.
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

## Evidence still needed

- Confirmed product requirements / JTBD from PUCAR (not only statutory Requirements).
- Which practice-note observations ([domain/practice-notes.md](domain/practice-notes.md))
  are in scope to design for vs background context only.

When answers exist, add a `docs/product/` layer (e.g. personas, journeys) rather than
folding assumptions into `domain/`.
