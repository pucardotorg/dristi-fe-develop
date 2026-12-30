# DSC signing messages

Updated: 2026-12-29
Status: implemented on `feature-DSC-Modal-Designs`. Seen in the sandbox; not tried with a real token or the backend. Review not independent.

## Current outcome

Signing a complaint with "My DSC" now says what went wrong and what to do, in 19 cases, all
inside the existing "Add your e-signature" window.

- Signing never started and the fix is short: a yellow notice above the ways to sign.
  No DSC set up, DSC not available, signing app not running, browser blocks the app, setup
  problem, token unplugged, own attempt still open.
- On a phone or tablet My DSC isn't listed, so there is nothing to say.
- Signing started and ended without a saved signature: the outcome takes over the window.
  Taking too long, DSC not accepted (one general message and three exact ones), signature
  didn't go through, signed but not saved, complaint changed.
- While signing: the first-time browser question, the progress line, and a question before
  closing.

Where it lives: `lib/esign/dsc-cases.ts` (the cases and their buttons),
`lib/filing/dsc-signing.ts` (which failure is which case), `lib/filing/use-dsc-signing.ts`
(the run), `components/filing/dsc-messages.tsx` (the words on screen),
`components/filing/sign-flow-dialog.tsx` (the window).

## Decisions

| Date       | Decision and reason                                                                                                                                               | Source      | Status                  |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ----------------------- |
| 2026-12-29 | Keep the existing window and change the copy; no new layouts                                                                                                      | Neer        | implemented             |
| 2026-12-29 | Notice when signing never started, full window when it started and no signature was saved                                                                         | Neer        | implemented             |
| 2026-12-29 | Copy for all cases as picked in the review; three or more ordered steps read as a numbered list                                                                   | Neer        | implemented             |
| 2026-12-29 | My DSC stays listed when it can't be used; the message shows only after it is pressed                                                                             | Neer        | implemented             |
| 2026-12-29 | "Sent for signature" hides once a problem shows                                                                                                                   | Neer        | implemented             |
| 2026-12-29 | Trying again goes on with the attempt already open, because the backend refuses a second one for 20 to 25 minutes. Kept in memory only, so a page reload loses it | Coordinator | implemented             |
| 2026-12-29 | A signature made but not saved is kept in memory and only sent again, never signed twice                                                                          | Coordinator | implemented             |
| 2026-12-29 | "Go to Settings" opens a new tab: leaving Sign takes the complaint out of signature                                                                               | Coordinator | implemented             |
| 2026-12-29 | Sixty seconds without an answer from the signing app counts as taking too long                                                                                    | Coordinator | implemented, to confirm |
| 2026-12-30 | On a phone or tablet My DSC is left out of the list, with no message (Ashish's suggestion); a computer still lists it as above                                    | Neer        | implemented             |

## Changes and tradeoffs

- If DSC is ever the only way offered, a phone says "DSC signing needs a computer" instead of
  showing an empty list (coordinator's choice, 2026-12-30).
- The My DSC card is shared, so its new line ("Sign with your Digital Signature Certificate
  token.") also shows in the other signing windows.
- "How to set up your DSC" was agreed as a link and is left out: there is no such page.
- `getDscLink` and the sandbox-only `setSandboxDscScenario` are new in the e-sign contract.
  Against the backend `getDscLink` isn't connected, so "no DSC set up" cannot show there.
- Wrong person, expired and unlicensed DSC show the general "This DSC wasn't accepted"
  until the backend sends a separate code for each.
- The sandbox has a list that picks what the next press of My DSC does.

- Hindi (asked for by Neer, 2026-12-29): every message is in Hindi, and so is the "Signature
  added" window that a DSC signature ends on, which was fixed English before. Still English
  there: role names ("Advocate on record") and the sandbox controls. The Aadhaar e-sign
  outcome messages (`esignOutcome_*`) are English in `hi.json`, outside this work.

## Verification and open work

- Unit tests (2374), type check and lint pass. All 19 cases were opened in headless Chromium
  at 1280 and 375 px and in dark mode; a sample at 768 and 1024 px. All 19 were also opened in Hindi at 1280 and 375 px.
- `check:spacing`, `check:typography` and `check:lint-exceptions` fail on lines this change
  did not write. `check:ds-fresh` fails: the local design system is off its pin.
- Not checked: a real token and signing app, Chrome's own permission question, the backend,
  a person with no Aadhaar option in the browser, a production build.
- Corrected 2026-12-30: "Your last attempt is still open" named the attempt's expiry, 5 to 10
  minutes before the backend lets go of it. It now names the end of the longest wait, 25
  minutes after the attempt began. dristi-be PR 570 cuts this to 30 seconds for the person
  signing; other signers still wait.
- Open questions are in `docs/product/open-questions.md`, "DSC signing".
