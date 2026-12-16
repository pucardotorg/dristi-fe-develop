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
- Case access code on the case page: the lead designer asked that a case's parties and the
  advocates on its vakalatnama see the code, hidden until shown and copyable, and that
  office staff and the court do not (2026-12-07). Not yet known: whether the backend gives
  the code to them, whether one code serves the whole case or each side has its own, and
  when a case first gets one. The design assumes one code per case, as the join flow does
  (JOIN-13), and shows the card only when the case has a code.
- Service outages (Settings → Integrations): the banner names another way to do the job
  where the app has one (owner, 2026-12-07). It tells people to use the SMS OTP while email
  is down, and the email OTP while SMS is down, assuming sign-in sends the OTP both ways:
  is that true? e-Payment and iCoPS name no other way. Is there one the banner should name
  (paying at the court counter, serving summons on paper)?
- SMS and email updates (Settings → Preferences): turning one off now asks first and says
  "Hearing and court updates will no longer be sent by SMS" (stakeholder review, 9 Dec
  2026). Which messages actually stop? Summons, notices and OTPs may have to go out
  regardless; if so, the warning should name only what stops. Draft copy until answered.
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
  until the backend is fixed. Open: the backend also saves a refusal as a `FAILED` payment
  with e-GRAS's technical message as its reason, so a reopened attempt would read "Payment
  didn't go through" with that message under Reason. Engineering is asking which
  `failure_code` a refusal carries, so it can be shown as refused instead (9 Dec). Open: whether e-GRAS ever turns a cancelled payment into
  failed, and after how long; until it does, the payer sees pending and cannot pay again. Pending: the draft keeps the attempt (reference,
  amount, last checked), Pay stays closed so the fee cannot be taken twice, and the filer
  can only check its status. Paid but not filed (the gateway confirmed the payment, but
  the backend could not send the case to scrutiny, for example its court-routing rules are
  missing): told as "Payment received, case not filed yet", info, with the facts, Check again and a link to
  Support. The copy promises nothing automatic, because the backend retries the filing
  only about three times, within minutes of the payment (`notify_payment_completed`,
  `max_retries=3`); after that only `submit-for-scrutiny` (what Check again calls) files
  it. The filing date stays the payment's time either way (`_settled_at`). Pay stays
  closed, and the Pending payment tab shows the row as paid, outside bulk payment. Open:
  how long a payment may stay pending before the gateway
  calls it failed; whether the filer can edit or delete the draft while it is pending;
  whether the payment-pending notification (batch 17) also covers this case; and the
  copy, which needs PM sign-off.
- Sessions and inactivity: should a signed-in session end after a period of inactivity,
  and after how long, per role (citizen, court staff)? The backend sets no idle limit
  today, so a session lasts as long as its cookie. The app shows "Your session has ended"
  only once the backend refuses a call. A warning before expiry ("Still there?", the DS
  `SessionTimeout`) needs that limit and a way to extend the session, neither of which
  exists yet.
- Filing drafts, where the filer is: the step they were last on, the steps they have
  opened and the notices they have dismissed are kept in this browser's localStorage, one
  key per draft (issue #79). Discarding a draft in this browser removes its key; nothing
  else does: a filed draft, or one discarded on another device, keeps its key, and no key
  expires. How long should this be kept, and should it be cleared when the filing leaves
  the draft stage? Another device starts from the first step, with no ticks and nothing
  dismissed.
- Case stages and outcomes: the app has 7 stages (Scrutiny to Reserved for judgment) and
  shows Compounded as an outcome. The Case Lifecycle PRD (dristi-be `case-lifecycle.md`)
  has 17 primary stages and lists Settled, Transferred and Abated, with no Compounded.
  View Case now shows a closed case as Post-Judgement or Post-Disposal with its outcome
  beside it (2026-12-10), counting Compounded as Post-Disposal. Should Compounded read as
  Settled, and should the full stage list be aligned now? Asked of the PM.
- Which courts leave out the one-PDF case file download (case-file.md CFL-15 lets a court
  choose)? No state has said. The prototype turns it off for Punjab & Haryana only so both
  ways can be shown (`caseFileSinglePdf` in `lib/court/profiles.ts`, 2026-12-10); that
  is not a decision about the state.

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
- Paper signing, the complainant's OTP (`SIG-05`): how long does it stay valid, and how
  often can it be resent? The PRD does not say. The upload screen sends it from the
  complainant's row when they are ready to read it out, shows when it was sent and offers
  Resend, but shows no countdown until the backend sets a validity (2026-12-10).
- Paper signing, a confirmation's scope (`SIG-05`): does the OTP confirm the signature on
  one uploaded copy, or the person, for any copy? The window assumes the copy: replacing
  it clears every confirmation, and none is taken before a copy is attached. The backend
  would need to record which copy each confirmation was made on.

## Evidence still needed

- Confirmed product requirements / JTBD from PUCAR (not only statutory Requirements).
- Which practice-note observations ([domain/practice-notes.md](domain/practice-notes.md))
  are in scope to design for vs background context only.

When answers exist, add a `docs/product/` layer (e.g. personas, journeys) rather than
folding assumptions into `domain/`.
