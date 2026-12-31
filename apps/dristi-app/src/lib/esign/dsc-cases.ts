/**
 * What can stop a DSC signature, by name, and what the signing window offers for each.
 * The words are in the message catalog (`dscSigning_…`); which failure is which case is
 * decided in `lib/filing/dsc-signing.ts`. Today's signing can only run into some of them;
 * the rest are built, and seen in the sandbox's preview, until it can (`dscScreenFor`).
 *
 * The rule that splits them (owner, 2026-12-29): a signature that never started, with a
 * short fix, is said in the window the person is already in (`DscNotice`). One that was
 * started and came back without a saved signature takes the window over, as an Aadhaar
 * attempt does (`DscOutcome`).
 */

/** Said above the ways to sign, in the window as it is. */
export type DscNotice =
  /** A phone or tablet, with no other way to e-sign offered (`dscChoice`). */
  | "phone"
  /** The person has not added a DSC in Settings. */
  | "link"
  /** DSC signing is switched off, or not set up, on our side. */
  | "off"
  /** Nothing answered on this computer: the signing app is not running. */
  | "app"
  /** The browser was not let through to the signing app. */
  | "browser"
  /** The signing app is out of date or not set up: trying again never helps. */
  | "setup"
  /** The signing app is open, with no token in it. */
  | "token"
  /** The person's own earlier attempt is still open on the backend, which refuses another. */
  | "open";

/** Takes the window over. */
export type DscOutcome =
  /** The signing app never answered. */
  | "slow"
  /** The backend refused the certificate and does not say why. */
  | "cert"
  /** The certificate is not the one added in Settings. */
  | "wrong"
  | "expired"
  /** The certificate is not from an authority licensed to issue one in India. */
  | "refused"
  /** The signature could not be used: damaged, not over this document, or too late. */
  | "verify"
  /** Signed, but it has not reached the case. The signature is kept, and can be sent again. */
  | "save"
  /** The complaint was edited after it was opened, so the signature is on an old copy. */
  | "changed";

/** What the signing window shows for a DSC that did not sign. */
export type DscScreen =
  { kind: "notice"; notice: DscNotice } | { kind: "outcome"; outcome: DscOutcome };

/**
 * How My DSC is offered. A phone or tablet can't take the token, so it is left out there
 * (owner, 2026-12-30). Left out with nothing else offered, the list would be empty: the
 * window says to use a computer instead.
 */
export function dscChoice(on: {
  dscOffered: boolean;
  aadhaarOffered: boolean;
  handheld: boolean;
}): "card" | "needs-computer" | "none" {
  if (!on.dscOffered) return "none";
  if (!on.handheld) return "card";
  return on.aadhaarOffered ? "none" : "needs-computer";
}

/** The buttons under an outcome. */
export type DscAction =
  "again" | "aadhaar" | "later" | "save-again" | "close-unsaved" | "open-latest";

/**
 * An outcome's buttons: the quieter one first, then the main one (`DscAction` last).
 * Aadhaar is offered only where the backend offers it. A certificate that was refused is
 * refused every time, so Aadhaar leads there; for one known to be expired or not accepted,
 * trying again is not offered at all.
 */
export function dscActions(outcome: DscOutcome, aadhaarOffered: boolean): readonly DscAction[] {
  switch (outcome) {
    case "slow":
    case "wrong":
    case "verify":
      return [aadhaarOffered ? "aadhaar" : "later", "again"];
    case "cert":
      return aadhaarOffered ? ["again", "aadhaar"] : ["later", "again"];
    case "expired":
    case "refused":
      return aadhaarOffered ? ["later", "aadhaar"] : ["later"];
    case "save":
      return ["close-unsaved", "save-again"];
    case "changed":
      return ["later", "open-latest"];
  }
}

/**
 * Sandbox only: a DSC screen to look at, chosen in the signing window. It is shown as it
 * is, with nothing signed behind it. `none` is the window as it opens; `first` is the line
 * for the browser's own question; `long` is a signature under way, to close the window on;
 * `phone` leaves My DSC out, as a phone does.
 */
export type SandboxDscPreview = "none" | "first" | "long" | DscNotice | DscOutcome;

/** In the order a person meets them, as the design review lists them. */
export const SANDBOX_DSC_PREVIEWS: readonly SandboxDscPreview[] = [
  "none",
  "phone",
  "link",
  "off",
  "first",
  "app",
  "browser",
  "setup",
  "long",
  "token",
  "slow",
  "cert",
  "wrong",
  "expired",
  "refused",
  "verify",
  "save",
  "changed",
  "open",
];

/** The screen a preview shows; `null` for one that is the window itself in another state. */
export function previewedScreen(preview: SandboxDscPreview): DscScreen | null {
  switch (preview) {
    case "none":
    case "first":
    case "long":
    case "phone":
      return null;
    case "slow":
    case "cert":
    case "wrong":
    case "expired":
    case "refused":
    case "verify":
    case "save":
    case "changed":
      return { kind: "outcome", outcome: preview };
    default:
      return { kind: "notice", notice: preview };
  }
}
