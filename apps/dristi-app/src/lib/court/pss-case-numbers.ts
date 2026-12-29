/**
 * The numbers of the sample cases filed under Section 25 of the PSS Act, as Kerala writes
 * them.
 *
 * Punjab & Haryana registers a PSS case as COMA and a cheque case as NACT (case-numbers PRD
 * §3, `SCR-13`). The number rule (`localize.ts`) runs on plain text and cannot see a case's
 * type, so the numbers are written out here, as Gujarat's types are (`gujarat-case-types.ts`).
 * `pss-case-numbers.test.ts` checks the list against the cases, both ways: a PSS case
 * missing here, or a cheque case sharing one of these numbers, fails it.
 *
 * The court's generated register cases are not listed: they draw on the same sequences,
 * so their screens pass the type with the number.
 */
const PSS_CASE_NUMBERS: ReadonlySet<string> = new Set([
  // Court side: hearings, all cases, scheduling, cognizance, registration, scrutiny.
  "ST/247/2026",
  "ST/252/2026",
  "ST/255/2026",
  "ST/258/2026",
  "ST/147/2026",
  "ST/195/2026",
  "ST/267/2026",
  "ST/57/2025",
  "ST/79/2026",
  "CMP/1350/2026",
  "CMP/2041/2025",
  "KL-001629-2025",
  "CMP/1825/2025",
  "KL-001228-2025",
  "KL-001722-2025",
  "KL-001490-2025",
  "F/AHM/2026/00319",
  // Process: these samples are written with Gujarat's prefix.
  "eCC/1702/2026",
  "eCC/1499/2026",
  "eCC/1690/2026",
  // Advocate and litigant side.
  "CMP/1866/2026",
  "ST/88/2026",
  "ST/1102/2026",
  "ST/1044/2026",
  "ST/848/2026",
  "CC/848/2026",
  "CMP/2406/2026",
  "KL-001139-2024",
  // The other advocates' matters on the day's cause list.
  ...[321, 341, 351, 361, 371, 381, 411].map((n) => `ST/${n}/2026`),
  ...[306, 316, 326, 336, 346, 356, 366, 376, 386, 396, 406, 416].map((n) => `ST/${n}/2025`),
]);

/** Whether a stored number is a sample PSS case's: "ST 88/2026" and "ST/88/2026" are one. */
export function isPssCaseNumber(number: string): boolean {
  return PSS_CASE_NUMBERS.has(number.trim().replace(/^(ST|CMP|CC) /, "$1/"));
}
