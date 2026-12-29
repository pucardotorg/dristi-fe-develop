/**
 * A filed value as the complaint prints it (efiling §16.3, `DOC-05`), for the court screens
 * that show what was filed: a date as `15 January 2025`, an amount as `₹4,50,000`. Anything
 * else is left to the caller.
 */

import { toLongDate } from "@/lib/filing/format";

import { formatRupees } from "./register-rows";

/**
 * What a court screen shows for a value the filing has none for, as the case file does: an
 * unanswered field reads as said, not as a blank where a value should be.
 */
export const NOT_PROVIDED = "Not provided";

/** The filed amounts: the cheque's (`CHQ-2`) and a part payment's (`LDN-11`). */
const AMOUNT_FIELDS = new Set(["CHQ-2", "LDN-11"]);

/** A day as the backend stores it, `yyyy-mm-dd`. */
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The printed form of a filed date or amount, or `null` when `value` is neither. `ref` is the
 * field's ref (`CHQ-2[0]`), which says whether a number is an amount.
 */
export function printedValue(ref: string, value: unknown): string | null {
  if (typeof value === "number" && AMOUNT_FIELDS.has(ref.replace(/\[\d+\]$/, ""))) {
    return formatRupees(value);
  }
  if (typeof value === "string" && ISO_DATE.test(value)) return toLongDate(value);
  return null;
}
