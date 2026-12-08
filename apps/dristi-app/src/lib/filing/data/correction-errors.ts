/**
 * The resubmit refusal both repositories raise when a flag is still unanswered.
 *
 * After a send-back at Scrutiny the filer answers every flag before resubmitting (spec 0024
 * §5.3, the backend's `E09022 FLAGS_UNANSWERED`). The backend names the unanswered flags
 * only inside its message, so `http.ts` reads the ids out of it; the sandbox knows them
 * directly. Either way the screen gets the same error and can say which items are left.
 */

/** The backend's error code for a resubmit with unanswered flags. */
export const E_FLAGS_UNANSWERED = "E09022";

export class UnansweredFlagsError extends Error {
  override readonly name = "UnansweredFlagsError";

  constructor(
    /** The ids of the flags still unanswered, when known (may be empty). */
    readonly flagIds: readonly string[],
    message = "Answer every flag before resubmitting.",
  ) {
    super(message);
  }
}

export function isUnansweredFlagsError(error: unknown): error is UnansweredFlagsError {
  return error instanceof UnansweredFlagsError;
}

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

/** The flag ids in the backend's `E09022` message ("… 2 not answered: <id>, <id>."). */
export function flagIdsInMessage(message: string): string[] {
  return message.match(UUID) ?? [];
}
