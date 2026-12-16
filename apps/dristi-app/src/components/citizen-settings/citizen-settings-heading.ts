/** The open section's heading. */
export const CITIZEN_SETTINGS_HEADING_ID = "citizen-settings-section";

/**
 * Where focus goes when the control that opened a window is gone once it closes (a sent
 * request hides Request advocate profile; a removed DSC takes its Remove button): the
 * section heading, just above what changed, rather than the page body.
 */
export function focusCitizenSettingsHeading() {
  document.getElementById(CITIZEN_SETTINGS_HEADING_ID)?.focus();
}
