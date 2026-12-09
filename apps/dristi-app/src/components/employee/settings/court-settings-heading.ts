/** The open section's heading. */
export const COURT_SETTINGS_HEADING_ID = "court-settings-section";

/**
 * Where focus goes when the control that opened a window is gone once it closes (a sent
 * request hides Request a change; a removed DSC takes its Remove button): the section
 * heading, just above what changed, rather than the page body.
 */
export function focusCourtSettingsHeading() {
  document.getElementById(COURT_SETTINGS_HEADING_ID)?.focus();
}
