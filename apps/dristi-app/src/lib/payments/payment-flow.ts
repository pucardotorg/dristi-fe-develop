/**
 * The browser's side of a payment round trip, as plain functions: which items to pay,
 * how to group the bill for reading, how to read the return to this app, and how long to
 * keep asking for the outcome.
 */

import type { BillLine, Demand, PaymentStatus } from "./types";

/**
 * The landing route the backend sends the browser back to after the gateway. The
 * backend's `PAYMENT_UI_REDIRECT_URL` is this app's origin followed by this path
 * (dev: `https://fe.dristi-dev.in/payments/return`).
 */
export const PAYMENT_RETURN_PATH = "/payments/return";

/** The sandbox's stand-in for the gateway's page. */
export const SANDBOX_GATEWAY_PATH = "/payments/sandbox";

/**
 * The query the landing route adds when it takes the person back to Sign
 * (`?payment=<id>`): Sign shows that payment's outcome, once.
 */
export const PAYMENT_RESULT_PARAM = "payment";

/** Every item of the demand still to pay: the filing bill is always paid in full. */
export function unpaidItemIds(demand: Pick<Demand, "items">): string[] {
  return demand.items.filter((item) => item.status === "UNPAID").map((item) => item.id);
}

/** Charge types billed for serving the accused; everything else is a court fee. */
const PROCESS_CHARGES = new Set(["PROCESS_COURT_FEE", "EPOST_FEE"]);

export type BillGroups<T> = { court: T[]; process: T[] };

/** The bill split the way the pay dialog reads it: court fees, then process fees. */
export function groupBill<T extends Pick<BillLine, "chargeType">>(lines: T[]): BillGroups<T> {
  return {
    court: lines.filter((line) => !PROCESS_CHARGES.has(line.chargeType)),
    process: lines.filter((line) => PROCESS_CHARGES.has(line.chargeType)),
  };
}

/** The sum of some lines, kept to paise. */
export function sumAmounts(lines: { amount: number }[]): number {
  return Math.round(lines.reduce((total, line) => total + line.amount, 0) * 100) / 100;
}

/** What the backend's redirect carries. `status` is a hint; the payment is the answer. */
export type PaymentReturn = { paymentId: string; statusHint: string | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The return to this app, or `null` when it names no payment. A batch return
 * (`batch_id`) is not read: the filing bill is one demand, paid as one payment.
 */
export function parsePaymentReturn(params: URLSearchParams): PaymentReturn | null {
  const paymentId = params.get("payment_id")?.trim() ?? "";
  if (!UUID.test(paymentId)) return null;
  return { paymentId, statusHint: params.get("status")?.trim() || null };
}

/** The attempt is over: nothing more will change it. */
export function isSettled(status: PaymentStatus): boolean {
  return status === "SUCCESS" || status === "FAILED" || status === "CANCELLED";
}

/** The attempt is still open at the gateway, so a new one for the same items is refused. */
export function isOpen(status: PaymentStatus): boolean {
  return status === "INITIATED" || status === "PENDING";
}

/**
 * How many times the landing page asks before saying the bank has not confirmed yet.
 * e-GRAS can take up to two hours; after about a minute the backend's poller finishes
 * the job and the person is told so.
 */
export const MAX_POLLS = 20;

/** The wait before poll `n` (0-based): quick at first, then every three seconds. */
export function pollDelayMs(n: number): number {
  return n < 3 ? 1000 : 3000;
}

/** A fresh id for one collection attempt (`client_request_id`). */
export function newClientRequestId(): string {
  return crypto.randomUUID();
}
