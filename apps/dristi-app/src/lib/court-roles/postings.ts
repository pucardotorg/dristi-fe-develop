/**
 * The courts a signed-in account can enter, flattened for the sign-in picker (REG-36).
 *
 * Pure: the login block renders these and the session reads one. A courtroom is a
 * posting; an establishment the caller is assigned to establishment-wide (no courtrooms
 * of its own listed) is a posting in its own right, so the picker never dead-ends on an
 * account with establishment-level access.
 */

import type { CourtEstablishment } from "./types";

export type Posting = {
  id: string;
  /** What the picker shows. */
  label: string;
  /** What the session's `court` becomes. */
  court: string;
  /** The establishment — the nearest thing to a district the response carries. */
  district: string;
};

export function postingsOf(establishments: CourtEstablishment[]): Posting[] {
  const postings: Posting[] = [];
  for (const establishment of establishments) {
    if (establishment.courtrooms.length > 0) {
      for (const room of establishment.courtrooms) {
        postings.push({
          id: room.id,
          label: room.name,
          court: room.name,
          district: establishment.name,
        });
      }
    } else {
      postings.push({
        id: establishment.id,
        label: establishment.name,
        court: establishment.name,
        district: establishment.name,
      });
    }
  }
  return postings;
}
