import { isApiError } from "@/lib/api";

/**
 * The reason the backend gave for refusing a request, ready to show, or `null` when it
 * gave none worth showing — the caller then keeps its own generic sentence.
 *
 * Only a refusal the person can act on counts: an HTTP 4xx whose body carried a message,
 * a registered error code or a field error. A 4xx with an empty body arrives as the API
 * client's own generic sentence, which says less than the screen's copy does, and a 5xx
 * or a network failure is not the person's to fix, so neither is returned.
 */
export function backendMessage(error: unknown): string | null {
  if (!isApiError(error) || error.kind !== "http") return null;
  if (error.status < 400 || error.status >= 500) return null;
  const body = error.body;
  const hasDetail =
    typeof body === "object" &&
    body !== null &&
    typeof (body as { detail?: unknown }).detail === "string";
  const said = hasDetail || error.codes.length > 0 || Object.keys(error.fieldErrors).length > 0;
  const message = error.message.trim();
  return said && message ? message : null;
}
