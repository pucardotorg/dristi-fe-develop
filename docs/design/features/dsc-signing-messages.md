# DSC signing messages

Updated: 2026-12-31
Status: screens and copy implemented on `feature-DSC-Modal-Designs`; signing itself is unchanged. Seen in the sandbox; not tried with a real token or the backend. Review not independent.

## Current outcome

Signing a complaint with "My DSC" has a screen for each of 19 cases, saying what went wrong
and what to do, all inside the existing "Add your e-signature" window. Signing itself runs as
it did before (`signCaseWithDsc`), so only the cases it can already run into show for real.
Engineering asked for that split (Ashish, PR 239, 2026-12-31): a change to how signing runs
can only be tested with a token and the signing app.

- Shown by today's signing: signs normally, signing app not running, token unplugged, DSC not
  available, DSC not accepted (the general message), signature didn't go through, complaint
  changed. On a phone or tablet My DSC isn't listed, so there is nothing to say.
- Sandbox preview only, until engineering builds what leads to them: no DSC set up, browser
  blocks the app, first time signing, taking too long, the question before closing while
  signing, signed but not saved, own attempt still open, someone else's DSC, DSC expired, DSC
  not from a licensed authority, setup problem.
- Two forms. Signing never started and the fix is short: a yellow notice above the ways to
  sign. It started and ended without a saved signature: the outcome takes over the window.
- A server that is down, or gives no answer, is not a DSC case: it reads as it does for
  Aadhaar.

Where it lives: `lib/esign/dsc-cases.ts` (the cases and their buttons),
`lib/filing/dsc-signing.ts` (`dscScreenFor`: which error is which screen),
`components/filing/dsc-messages.tsx` (the words on screen),
`components/filing/sign-flow-dialog.tsx` (the window).

## Decisions

| Date       | Decision and reason                                                                                                                                               | Source                              | Status                                |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | ------------------------------------- |
| 2026-12-29 | Keep the existing window and change the copy; no new layouts                                                                                                      | Neer                                | implemented                           |
| 2026-12-29 | Notice when signing never started, full window when it started and no signature was saved                                                                         | Neer                                | implemented                           |
| 2026-12-29 | Copy for all cases as picked in the review; three or more ordered steps read as a numbered list                                                                   | Neer                                | implemented                           |
| 2026-12-29 | My DSC stays listed when it can't be used; the message shows only after it is pressed                                                                             | Neer                                | implemented                           |
| 2026-12-29 | "Sent for signature" hides once a problem shows                                                                                                                   | Neer                                | implemented                           |
| 2026-12-29 | Trying again goes on with the attempt already open, because the backend refuses a second one for 20 to 25 minutes. Kept in memory only, so a page reload loses it | Coordinator                         | taken out 2026-12-31, for engineering |
| 2026-12-29 | A signature made but not saved is kept in memory and only sent again, never signed twice                                                                          | Coordinator                         | taken out 2026-12-31, for engineering |
| 2026-12-29 | "Go to Settings" opens a new tab: leaving Sign takes the complaint out of signature                                                                               | Coordinator                         | implemented                           |
| 2026-12-29 | Sixty seconds without an answer from the signing app counts as taking too long                                                                                    | Coordinator                         | taken out 2026-12-31, for engineering |
| 2026-12-30 | On a phone or tablet My DSC is left out of the list, with no message (Ashish's suggestion); a computer still lists it as above                                    | Neer                                | implemented                           |
| 2026-12-31 | This PR changes screens and copy only; `signCaseWithDsc` stays as it is, and cases it can't run into are a sandbox preview                                        | Ashish (engineering), PR 239 review | implemented                           |
| 2026-12-31 | A server that is down says the same as for Aadhaar, not "DSC not available"                                                                                       | Ashish (engineering), PR 239 review | implemented                           |

## Changes and tradeoffs

- If DSC is ever the only way offered, a phone says "DSC signing needs a computer" instead of
  showing an empty list (coordinator's choice, 2026-12-30).
- The My DSC card is shared, so its new line ("Sign with your Digital Signature Certificate
  token.") also shows in the other signing windows.
- "How to set up your DSC" was agreed as a link and is left out: there is no such page.
- Wrong person, expired and unlicensed DSC show the general "This DSC wasn't accepted"
  until the backend sends a separate code for each.
- The sandbox has a list, "Sandbox: preview a DSC message", that shows any screen as it is.
  Nothing is signed behind it, so "Try again" and "Save again" there go back to the ways to
  sign.
- The working version of trying again, saving again, the time limit and the browser permission
  check is in commit bd5633f3, for engineering to start from or not.
- Known gap: a second try with a DSC within 30 seconds of the first is refused with E03011,
  which reads as someone else signing. For engineering; not changed here.
- Hindi (asked for by Neer, 2026-12-29): every message is in Hindi, and so is the "Signature
  added" window that a DSC signature ends on, which was fixed English before. Still English
  there: role names ("Advocate on record") and the sandbox controls. The Aadhaar e-sign
  outcome messages (`esignOutcome_*`) are English in `hi.json`, outside this work.

## Verification and open work

- 2026-12-31: unit tests (2986), type check and lint pass. All 19 screens were opened in
  headless Chromium in English at 1280 px and in Hindi at 375 px, and My DSC is left out on a
  simulated iPhone, iPad and Android phone. Nineteen errors were made to come out of today's
  signing calls in a throwaway copy, and each showed the screen or message it should.
- Not checked: a real token and signing app, Chrome's own permission question, the backend, a
  person with no Aadhaar option in the browser.
- "Your last attempt is still open" shows a sample time in the preview. The real one needs the
  backend to say when a person can sign again.
- Open questions are in `docs/product/open-questions.md`, "DSC signing".
