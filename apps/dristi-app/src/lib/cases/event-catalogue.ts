/**
 * The PM's event catalogue (PUCAR Dashboard 2027, Events/Case Updates): the
 * names and categories a case update carries (View Case `OVW-09`, `OVW-19`).
 *
 * Each builder is one catalogue row, its braces filled in for this case, so
 * "{Process Type} Sent" reads "Summons Sent". Names are the catalogue's own
 * words and casing, which is why they live here as English rather than as
 * message keys: they are event names the court's other screens and the
 * backend will share (the court's grouped history already uses them).
 *
 * Only the rows a screen can raise today are here. The rest of the catalogue
 * (process steps, parties joining, testimony, bail bonds) has no source in
 * the advocate's Overview yet.
 */

/** The catalogue's categories, as it spells them. */
export type EventCategory =
  "Filing" | "Orders" | "Applications and documents" | "Process" | "Parties" | "Hearing";

/** "Bail 12/2026", or just "Bail" before a number is given. */
function withNumber(type: string, number: string | null | undefined): string {
  const trimmed = number?.trim();
  return trimmed ? `${type} ${trimmed}` : type;
}

/** Filing · Case Filed: everyone has signed and the fee is paid. */
export function caseFiledEvent(): string {
  return "Case Filed";
}

/** Orders · Cognizance Taken. */
export function cognizanceTakenEvent(): string {
  return "Cognizance Taken";
}

/** Orders · Order Issued - {Title}. */
export function orderIssuedEvent(title: string): string {
  return `Order Issued - ${title.trim()}`;
}

/** Applications and documents · Application - {type} filed (ALC-01). */
export function applicationFiledEvent(type: string): string {
  return `Application - ${type} filed`;
}

/** Applications and documents · Application - {type} onboarded (ALC-04). */
export function applicationOnboardedEvent(type: string): string {
  return `Application - ${type} onboarded`;
}

export type ApplicationDecision = "Accepted" | "Rejected" | "Dismissed";

/**
 * Applications and documents · Application - {type} {number} Accepted,
 * Rejected or Dismissed: the deciding order is signed (ALC-16, ALC-19).
 */
export function applicationDecidedEvent(
  type: string,
  number: string | null | undefined,
  decision: ApplicationDecision,
): string {
  return `Application - ${withNumber(type, number)} ${decision}`;
}

/** Applications and documents · Objection against application - {type} {number} filed. */
export function objectionFiledEvent(type: string, number: string | null | undefined): string {
  return `Objection against application - ${withNumber(type, number)} filed`;
}

/** Applications and documents · Documents Submitted by {complainant/accused/court}. */
export function documentsSubmittedEvent(by: "complainant" | "accused" | "court"): string {
  const label = by === "complainant" ? "Complainant" : by === "accused" ? "Accused" : "Court";
  return `Documents Submitted by ${label}`;
}

/** True when an order's title says it takes cognizance. */
export function isCognizanceOrder(title: string): boolean {
  return /\bcogni[sz]ance\b/i.test(title);
}

/** Process · {Process Type} Issued: an order starts the process workflow (PRC-01). */
export function processIssuedEvent(processType: string): string {
  return `${processType.trim()} Issued`;
}

export type JoiningRole = "Accused" | "Complainant" | "Advocate" | "PoA-Holder";

/** Parties · {Accused/Complainant/Advocate/PoA-Holder} {Name} Joined Case. */
export function joinedCaseEvent(role: JoiningRole, name: string): string {
  return `${role} ${name.trim()} Joined Case`;
}
