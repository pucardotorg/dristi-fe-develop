import type { PartySideId } from "./parties";

/** Who is looking at the Parties tab, as far as Add address cares. */
export type AddressViewer = {
  /** Court staff sit on neither side. */
  court: boolean;
  /** The side the signed-in advocate works for on this case; null for the court. */
  side: PartySideId | null;
  /** Advocate-level access: an advocate on record (or a party in person), not office access. */
  advocateLevel: boolean;
};

/** The person whose pane is open. */
export type AddressSubject =
  | { kind: "witness" }
  | { kind: "litigant"; side: PartySideId; advocates: readonly string[]; partyInPerson: boolean };

/**
 * PTY-44: an address can be added for an accused until they join the case, or
 * for a witness, by the complainant side with advocate-level access and by
 * court staff. An accused has joined once an advocate appears for them or
 * they appear in person.
 */
export function canAddAddress(viewer: AddressViewer, subject: AddressSubject): boolean {
  const allowed = viewer.court || (viewer.side === "complainant" && viewer.advocateLevel);
  if (!allowed) return false;
  if (subject.kind === "witness") return true;
  if (subject.side !== "accused") return false;
  const joined = subject.partyInPerson || subject.advocates.length > 0;
  return !joined;
}
