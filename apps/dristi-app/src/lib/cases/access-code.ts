/**
 * Who sees a case's access code on its case page (lead designer, 2026-12-07).
 *
 * The code lets someone join the case (JOIN-13), and the join flow already tells
 * people that parties on the case can share it with them. So the people who can
 * bring someone in see it: the parties themselves, and the advocates on the
 * vakalatnama. Not office staff working on someone else's vakalatnama, and not
 * the clerk profile; the court has no use for it.
 */

/** Who is reading the case page. */
export type AccessCodeViewer = {
  /** The case page's reader: the bar's side or the court's (`CaseReader`). */
  reader: "advocate" | "court";
  /** The profile the person is acting as (`ProfileRole`). */
  profile: "litigant" | "advocate" | "clerk";
  /** How an advocate reaches the case (`ViewerAccess`). */
  access: "vakalatnama" | "office";
};

export function canSeeAccessCode({ reader, profile, access }: AccessCodeViewer): boolean {
  if (reader === "court") return false;
  if (profile === "litigant") return true;
  return profile === "advocate" && access === "vakalatnama";
}

/** The code at rest: one mark per digit, so its length still reads. */
export function maskAccessCode(code: string): string {
  return "•".repeat(code.length);
}
