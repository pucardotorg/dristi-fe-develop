import type * as React from "react";

/**
 * What the Sign screen (`sign-screen.tsx`) hands each of the four signing queues it hosts:
 * its own header — "Sign", the total and the kind pills — in place of the queue's. Given
 * the queue's live count so the pill for the open kind follows signing. Opened by its own
 * URL, a queue keeps its own header.
 */
export type SignQueueScreenProps = {
  header?: (waiting: number) => React.ReactNode;
};
