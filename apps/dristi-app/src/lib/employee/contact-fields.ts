/**
 * The filed fields whose value is a list of contacts: one entry per mobile number or email
 * the filer added for an accused, their representative or a witness (efiling `ACC-6`, `ACC-7`,
 * `ACC-16`, `ACC-17`, `WIT-5`, `WIT-6`). Court screens show each entry on its own line, as the
 * complaint prints it.
 */
const CONTACT_LIST_FIELDS = new Set(["ACC-6", "ACC-7", "ACC-16", "ACC-17", "WIT-5", "WIT-6"]);

/** Whether a field ref (`ACC-6[1]`) holds a list of contacts. */
export function isContactListRef(ref: string): boolean {
  return CONTACT_LIST_FIELDS.has(ref.replace(/\[\d+\]$/, ""));
}
